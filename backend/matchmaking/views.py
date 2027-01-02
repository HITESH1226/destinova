"""API views for Dashboard, Discover, Interests, Chat (with 3-free quota), Blocks, and Notifications."""
from datetime import date, timedelta
from django.contrib.auth import get_user_model
from django.db.models import Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import IsActiveMember
from core.models import Subscription
from profiles.matching import compute_match_score
from profiles.models import Profile
from profiles.serializers import PublicProfileCardSerializer
from profiles.views import build_relationship_context
from .models import (
    Block,
    ContactUnlock,
    Conversation,
    IgnoredProfile,
    Interest,
    Message,
    Notification,
    ProfileView,
    Report,
    Shortlist,
)
from .serializers import (
    InterestSerializer,
    MessageSerializer,
    NotificationSerializer,
    ReportCreateSerializer,
)

User = get_user_model()
FREE_MESSAGE_LIMIT = 3  # Free messages allowed per accepted chat before requiring a paid plan


# ---------------------------------------------------------------------------
# Small helper functions reused across multiple views below
# ---------------------------------------------------------------------------

def _has_active_subscription(user):
    """Return True if the user currently has a non-expired paid membership."""
    return Subscription.objects.filter(
        user=user, status='active', ends_at__gt=timezone.now()
    ).exists()


def _chat_quota(user, conversation):
    """Check how many free messages remain for this user in this conversation."""
    is_premium = _has_active_subscription(user) or user.is_admin_role
    sent_count = conversation.messages.filter(sender=user).count()
    remaining_free = None if is_premium else max(0, FREE_MESSAGE_LIMIT - sent_count)
    return {
        'is_premium': is_premium,
        'free_limit': FREE_MESSAGE_LIMIT,
        'sent_count': sent_count,
        'remaining_free': remaining_free,
        'locked': (not is_premium) and (sent_count >= FREE_MESSAGE_LIMIT),
    }


def _blocked_user_ids(user):
    """Return IDs of users blocked BY me or users who blocked ME."""
    i_blocked = set(Block.objects.filter(blocker=user).values_list('blocked_id', flat=True))
    blocked_me = set(Block.objects.filter(blocked=user).values_list('blocker_id', flat=True))
    return i_blocked | blocked_me


def _is_accepted_pair(user_a, user_b):
    """Return True if either user sent an interest that the other accepted."""
    return Interest.objects.filter(
        Q(sender=user_a, receiver=user_b, status='accepted')
        | Q(sender=user_b, receiver=user_a, status='accepted')
    ).exists()


def _base_candidate_queryset(user):
    """Return approved, visible, active member profiles excluding self and blocked users."""
    excluded = _blocked_user_ids(user) | {user.id}
    return (
        Profile.objects.select_related('user')
        .prefetch_related('photos')
        .filter(
            approval_status='approved',
            is_hidden=False,
            user__is_active=True,
            user__is_suspended=False,
            user__role='user',
        )
        .exclude(user_id__in=excluded)
    )


# ---------------------------------------------------------------------------
# Member Dashboard & Match Discovery
# ---------------------------------------------------------------------------

class UserDashboardView(APIView):
    """GET /api/match/dashboard/ - Load stats, top matches, recent viewers, and alerts."""
    permission_classes = [IsActiveMember]

    def get(self, request):
        user = request.user
        profile, _ = Profile.objects.get_or_create(
            user=user,
            defaults={'full_name': user.username, 'gender': 'other'},
        )
        pref = getattr(user, 'partner_preference', None)

        candidates = _base_candidate_queryset(user)
        ignored_ids = set(IgnoredProfile.objects.filter(user=user).values_list('target_id', flat=True))
        if ignored_ids:
            candidates = candidates.exclude(user_id__in=ignored_ids)
        if pref and pref.preferred_gender in ('male', 'female'):
            candidates = candidates.filter(gender=pref.preferred_gender)

        scored = []
        for cand in candidates:
            scored.append((compute_match_score(user, cand)['score'], cand))
        scored.sort(key=lambda pair: pair[0], reverse=True)
        top_profiles = [pair[1] for pair in scored[:4]]
        ctx = build_relationship_context(request, [p.user_id for p in top_profiles])

        received_pending = Interest.objects.filter(receiver=user, status='pending').count()
        sent_pending = Interest.objects.filter(sender=user, status='pending').count()
        accepted_count = Interest.objects.filter(
            Q(sender=user, status='accepted') | Q(receiver=user, status='accepted')
        ).count()
        shortlist_count = Shortlist.objects.filter(user=user).count()
        views_count = ProfileView.objects.filter(viewed=user).values('viewer_id').distinct().count()
        unread_notifications = Notification.objects.filter(user=user, is_read=False).count()

        conv_ids = Conversation.objects.filter(Q(user1=user) | Q(user2=user)).values_list('id', flat=True)
        unread_messages = Message.objects.filter(conversation_id__in=conv_ids, is_read=False).exclude(sender=user).count()

        recent_notifs = Notification.objects.filter(user=user)[:5]
        active_sub = Subscription.objects.select_related('plan').filter(
            user=user, status='active', ends_at__gt=timezone.now()
        ).order_by('-ends_at').first()
        recent_views = (
            ProfileView.objects.select_related('viewer__profile')
            .filter(viewed=user, viewer__is_active=True, viewer__is_suspended=False)
            .order_by('-created_at')
        )
        seen_viewers = set()
        viewer_profiles = []
        for pv in recent_views:
            if pv.viewer_id in seen_viewers:
                continue
            p = getattr(pv.viewer, 'profile', None)
            if p and p.approval_status == 'approved':
                seen_viewers.add(pv.viewer_id)
                viewer_profiles.append(p)
            if len(viewer_profiles) >= 4:
                break
        v_ctx = build_relationship_context(request, [p.user_id for p in viewer_profiles])

        return Response({
            'profile_code': profile.profile_code,
            'full_name': profile.full_name,
            'approval_status': profile.approval_status,
            'rejection_reason': profile.rejection_reason,
            'completeness_score': profile.completeness_score,
            'is_hidden': profile.is_hidden,
            'free_message_limit': FREE_MESSAGE_LIMIT,
            'active_plan': {
                'name': active_sub.plan.name,
                'ends_at': active_sub.ends_at,
                'contact_unlocks_remaining': active_sub.contact_unlocks_remaining,
            } if active_sub else None,
            'stats': {
                'received_pending': received_pending,
                'sent_pending': sent_pending,
                'accepted_matches': accepted_count,
                'shortlisted': shortlist_count,
                'profile_views': views_count,
                'unread_notifications': unread_notifications,
                'unread_messages': unread_messages,
            },
            'top_matches': PublicProfileCardSerializer(top_profiles, many=True, context=ctx).data,
            'recent_viewers': PublicProfileCardSerializer(viewer_profiles, many=True, context=v_ctx).data,
            'recent_notifications': NotificationSerializer(recent_notifs, many=True).data,
        })


class DiscoverProfilesView(APIView):
    """GET /api/match/discover/ - Filter, score, and sort candidate profiles."""
    permission_classes = [IsActiveMember]

    def get(self, request):
        user = request.user
        tab = request.query_params.get('tab', 'all').lower()
        qs = _base_candidate_queryset(user)

        ignored_ids = set(IgnoredProfile.objects.filter(user=user).values_list('target_id', flat=True))
        shortlisted_ids = set(Shortlist.objects.filter(user=user).values_list('target_id', flat=True))

        if tab == 'shortlisted':
            qs = qs.filter(user_id__in=shortlisted_ids)
        elif tab == 'ignored':
            qs = qs.filter(user_id__in=ignored_ids)
        else:
            qs = qs.exclude(user_id__in=ignored_ids)

        # Filters
        q = request.query_params.get('q', '').strip()
        if q:
            qs = qs.filter(
                Q(full_name__icontains=q)
                | Q(profile_code__icontains=q)
                | Q(city__icontains=q)
                | Q(profession__icontains=q)
                | Q(education__icontains=q)
                | Q(community__icontains=q)
            )

        gender = request.query_params.get('gender', '').strip().lower()
        if gender in ('male', 'female', 'other'):
            qs = qs.filter(gender=gender)
        elif tab in ('all', 'recommended', 'mutual'):
            pref = getattr(user, 'partner_preference', None)
            if pref and pref.preferred_gender in ('male', 'female') and not q:
                qs = qs.filter(gender=pref.preferred_gender)

        min_age = request.query_params.get('min_age')
        max_age = request.query_params.get('max_age')
        today = date.today()
        if min_age and min_age.isdigit():
            max_dob = today - timedelta(days=int(min_age) * 365 + int(min_age) // 4)
            qs = qs.filter(date_of_birth__lte=max_dob)
        if max_age and max_age.isdigit():
            min_dob = today - timedelta(days=(int(max_age) + 1) * 365 + (int(max_age) + 1) // 4)
            qs = qs.filter(date_of_birth__gte=min_dob)

        for param, field in [
            ('religion', 'religion__iexact'),
            ('city', 'city__icontains'),
            ('marital_status', 'marital_status__iexact'),
            ('diet', 'diet__iexact'),
            ('mother_tongue', 'mother_tongue__iexact'),
        ]:
            val = request.query_params.get(param, '').strip()
            if val:
                qs = qs.filter(**{field: val})

        if request.query_params.get('verified_only') == 'true':
            qs = qs.filter(user__is_verified=True)

        sort_by = request.query_params.get('sort', 'best').lower()
        if tab == 'new' or sort_by == 'newest':
            qs = qs.order_by('-created_at')
            profiles = list(qs[:60])
        elif sort_by == 'age_asc':
            profiles = [p for p in qs if p.date_of_birth] + [p for p in qs if not p.date_of_birth]
            profiles.sort(key=lambda p: (p.age if p.age is not None else 999))
            profiles = profiles[:60]
        elif sort_by == 'age_desc':
            profiles = [p for p in qs if p.date_of_birth] + [p for p in qs if not p.date_of_birth]
            profiles.sort(key=lambda p: (p.age if p.age is not None else -1), reverse=True)
            profiles = profiles[:60]
        else:
            profiles = list(qs)
            scored = []
            for prof in profiles:
                my_score = compute_match_score(user, prof)['score']
                if tab == 'mutual':
                    viewer_prof = getattr(user, 'profile', None)
                    reverse_score = compute_match_score(prof.user, viewer_prof)['score'] if viewer_prof else 0
                    if my_score >= 60 and reverse_score >= 60:
                        scored.append((round((my_score + reverse_score) / 2), prof))
                else:
                    scored.append((my_score, prof))
            scored.sort(key=lambda pair: pair[0], reverse=True)
            profiles = [pair[1] for pair in scored[:60]]

        ctx = build_relationship_context(request, [p.user_id for p in profiles])
        return Response({
            'count': len(profiles),
            'results': PublicProfileCardSerializer(profiles, many=True, context=ctx).data,
        })


# ---------------------------------------------------------------------------
# Interests (Send, Accept, Decline, Withdraw)
# ---------------------------------------------------------------------------

class InterestListCreateView(APIView):
    """GET/POST /api/match/interests/ - View interest boxes or send a new interest."""
    permission_classes = [IsActiveMember]

    def get(self, request):
        user = request.user
        box = request.query_params.get('box', 'received').lower()
        qs = Interest.objects.select_related('sender__profile', 'receiver__profile').prefetch_related(
            'sender__profile__photos', 'receiver__profile__photos'
        )
        if box == 'sent':
            qs = qs.filter(sender=user).exclude(status='withdrawn')
        elif box == 'accepted':
            qs = qs.filter(Q(sender=user, status='accepted') | Q(receiver=user, status='accepted'))
        elif box == 'declined':
            qs = qs.filter(Q(sender=user, status='declined') | Q(receiver=user, status='declined'))
        else:
            qs = qs.filter(receiver=user, status='pending')

        items = list(qs)
        uids = {i.sender_id for i in items} | {i.receiver_id for i in items}
        ctx = build_relationship_context(request, uids)
        return Response(InterestSerializer(items, many=True, context=ctx).data)

    def post(self, request):
        receiver_id = request.data.get('receiver_id')
        message = str(request.data.get('message', '')).strip()[:500]
        if not receiver_id:
            return Response({'detail': 'receiver_id is required.'}, status=status.HTTP_400_BAD_REQUEST)
        receiver = get_object_or_404(User, id=receiver_id, is_active=True, is_suspended=False)
        if receiver.id == request.user.id:
            return Response({'detail': 'You cannot send an interest to yourself.'}, status=status.HTTP_400_BAD_REQUEST)
        if Block.objects.filter(
            Q(blocker=request.user, blocked=receiver) | Q(blocker=receiver, blocked=request.user)
        ).exists():
            return Response({'detail': 'Cannot interact with this member.'}, status=status.HTTP_403_FORBIDDEN)

        # If reverse interest is already pending, auto-accept both!
        reverse = Interest.objects.filter(sender=receiver, receiver=request.user, status='pending').first()
        if reverse:
            reverse.status = 'accepted'
            reverse.save(update_fields=['status', 'updated_at'])
            Conversation.get_or_create_pair(request.user, receiver)
            sender_name = getattr(getattr(request.user, 'profile', None), 'full_name', request.user.username)
            Notification.objects.create(
                user=receiver,
                category='match',
                title='It’s a Mutual Match!',
                body=f'{sender_name} accepted your interest. You can now chat together.',
                link='/messages',
            )
            ctx = build_relationship_context(request, [request.user.id, receiver.id])
            return Response(InterestSerializer(reverse, context=ctx).data, status=status.HTTP_200_OK)

        existing = Interest.objects.filter(sender=request.user, receiver=receiver).first()
        if existing:
            if existing.status in ('pending', 'accepted'):
                return Response({'detail': f'Interest already {existing.status}.'}, status=status.HTTP_400_BAD_REQUEST)
            existing.status = 'pending'
            existing.message = message
            existing.save(update_fields=['status', 'message', 'updated_at'])
            interest = existing
        else:
            interest = Interest.objects.create(sender=request.user, receiver=receiver, message=message, status='pending')

        sender_name = getattr(getattr(request.user, 'profile', None), 'full_name', request.user.username)
        Notification.objects.create(
            user=receiver,
            category='interest',
            title='New Interest Received',
            body=f'{sender_name} expressed interest in your profile.',
            link='/interests',
        )
        ctx = build_relationship_context(request, [request.user.id, receiver.id])
        return Response(InterestSerializer(interest, context=ctx).data, status=status.HTTP_201_CREATED)


class InterestRespondView(APIView):
    """POST /api/match/interests/<id>/respond/ - Accept, decline, or withdraw an interest."""
    permission_classes = [IsActiveMember]

    def post(self, request, interest_id):
        interest = get_object_or_404(Interest, id=interest_id)
        action = str(request.data.get('action', '')).lower()
        user = request.user

        if action in ('accept', 'decline'):
            if interest.receiver_id != user.id:
                return Response({'detail': 'Only the recipient can respond to this interest.'}, status=status.HTTP_403_FORBIDDEN)
            if interest.status != 'pending':
                return Response({'detail': f'Cannot {action} an interest that is {interest.status}.'}, status=status.HTTP_400_BAD_REQUEST)
            interest.status = 'accepted' if action == 'accept' else 'declined'
            interest.save(update_fields=['status', 'updated_at'])

            actor_name = getattr(getattr(user, 'profile', None), 'full_name', user.username)
            if action == 'accept':
                Conversation.get_or_create_pair(interest.sender, interest.receiver)
                Notification.objects.create(
                    user=interest.sender,
                    category='match',
                    title='Interest Accepted!',
                    body=f'{actor_name} accepted your interest. Start a conversation now.',
                    link='/messages',
                )
            else:
                Notification.objects.create(
                    user=interest.sender,
                    category='interest',
                    title='Interest Update',
                    body=f'{actor_name} declined your interest.',
                    link='/interests',
                )
        elif action == 'withdraw':
            if interest.sender_id != user.id:
                return Response({'detail': 'Only the sender can withdraw this interest.'}, status=status.HTTP_403_FORBIDDEN)
            if interest.status != 'pending':
                return Response({'detail': 'Only pending interests can be withdrawn.'}, status=status.HTTP_400_BAD_REQUEST)
            interest.status = 'withdrawn'
            interest.save(update_fields=['status', 'updated_at'])
        else:
            return Response({'detail': 'Action must be accept, decline, or withdraw.'}, status=status.HTTP_400_BAD_REQUEST)

        ctx = build_relationship_context(request, [interest.sender_id, interest.receiver_id])
        return Response(InterestSerializer(interest, context=ctx).data)


# ---------------------------------------------------------------------------
# Safety & Bookmark Actions (Shortlist, Ignore, Block, Report, Contact Unlock)
# ---------------------------------------------------------------------------

class ToggleShortlistView(APIView):
    """POST /api/match/shortlist/<user_id>/ - Add or remove a profile from shortlist."""
    permission_classes = [IsActiveMember]

    def post(self, request, user_id):
        if user_id == request.user.id:
            return Response({'detail': 'Cannot shortlist yourself.'}, status=status.HTTP_400_BAD_REQUEST)
        target = get_object_or_404(User, id=user_id, is_active=True)
        existing = Shortlist.objects.filter(user=request.user, target=target).first()
        if existing:
            existing.delete()
            return Response({'shortlisted': False})
        Shortlist.objects.create(user=request.user, target=target)
        return Response({'shortlisted': True})


class ToggleIgnoreView(APIView):
    """POST /api/match/ignore/<user_id>/ - Hide or unhide a profile from Discover."""
    permission_classes = [IsActiveMember]

    def post(self, request, user_id):
        if user_id == request.user.id:
            return Response({'detail': 'Cannot ignore yourself.'}, status=status.HTTP_400_BAD_REQUEST)
        target = get_object_or_404(User, id=user_id, is_active=True)
        existing = IgnoredProfile.objects.filter(user=request.user, target=target).first()
        if existing:
            existing.delete()
            return Response({'ignored': False})
        IgnoredProfile.objects.create(user=request.user, target=target)
        Shortlist.objects.filter(user=request.user, target=target).delete()
        return Response({'ignored': True})


class ToggleBlockView(APIView):
    """POST /api/match/block/<user_id>/ - Block or unblock another member."""
    permission_classes = [IsActiveMember]

    def post(self, request, user_id):
        if user_id == request.user.id:
            return Response({'detail': 'Cannot block yourself.'}, status=status.HTTP_400_BAD_REQUEST)
        target = get_object_or_404(User, id=user_id)
        existing = Block.objects.filter(blocker=request.user, blocked=target).first()
        if existing:
            existing.delete()
            return Response({'blocked': False})
        Block.objects.create(blocker=request.user, blocked=target)
        Shortlist.objects.filter(user=request.user, target=target).delete()
        return Response({'blocked': True})


class BlockedListView(APIView):
    """GET /api/match/blocks/ - List all members currently blocked by me."""
    permission_classes = [IsActiveMember]

    def get(self, request):
        blocks = Block.objects.select_related('blocked__profile').filter(blocker=request.user)
        return Response([
            {
                'user_id': b.blocked_id,
                'full_name': getattr(getattr(b.blocked, 'profile', None), 'full_name', b.blocked.username),
                'profile_code': getattr(getattr(b.blocked, 'profile', None), 'profile_code', ''),
                'blocked_at': b.created_at,
            }
            for b in blocks
        ])


class ReportUserView(APIView):
    """POST /api/match/report/ - File a safety report for Admin moderation."""
    permission_classes = [IsActiveMember]

    def post(self, request):
        serializer = ReportCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        reported_user = serializer.validated_data['reported_user']
        if reported_user.id == request.user.id:
            return Response({'detail': 'You cannot report yourself.'}, status=status.HTTP_400_BAD_REQUEST)
        report = serializer.save(reporter=request.user)
        return Response(
            {'id': report.id, 'message': 'Thank you. Our moderation team has received your report.'},
            status=status.HTTP_201_CREATED,
        )


class UnlockContactView(APIView):
    """POST /api/match/unlock-contact/<user_id>/ - Reveal phone/email (free for accepted or uses 1 credit)."""
    permission_classes = [IsActiveMember]

    def post(self, request, user_id):
        target = get_object_or_404(User, id=user_id, is_active=True, is_suspended=False)
        target_profile = getattr(target, 'profile', None)
        if not target_profile:
            return Response({'detail': 'Profile not found.'}, status=status.HTTP_404_NOT_FOUND)
        if target_profile.contact_privacy == 'hidden':
            return Response({'detail': 'This member has kept their contact information private.'}, status=status.HTTP_403_FORBIDDEN)
        if ContactUnlock.objects.filter(user=request.user, target=target).exists():
            return Response({'unlocked': True, 'email': target.email, 'phone': target.phone or 'Not provided'})

        active_sub = Subscription.objects.filter(
            user=request.user, status='active', ends_at__gt=timezone.now(), contact_unlocks_remaining__gt=0
        ).order_by('-ends_at').first()

        if active_sub:
            active_sub.contact_unlocks_remaining -= 1
            active_sub.save(update_fields=['contact_unlocks_remaining'])
            ContactUnlock.objects.create(user=request.user, target=target)
            return Response({
                'unlocked': True,
                'email': target.email,
                'phone': target.phone or 'Not provided',
                'remaining_unlocks': active_sub.contact_unlocks_remaining,
            })

        if target_profile.contact_privacy == 'accepted' and _is_accepted_pair(request.user, target):
            ContactUnlock.objects.create(user=request.user, target=target)
            return Response({'unlocked': True, 'email': target.email, 'phone': target.phone or 'Not provided'})

        return Response(
            {'detail': 'Upgrade to a membership plan with contact unlocks to view this contact.'},
            status=status.HTTP_402_PAYMENT_REQUIRED,
        )


# ---------------------------------------------------------------------------
# Private Chat (with 3-free-messages paywall per accepted conversation)
# ---------------------------------------------------------------------------

class ConversationListView(APIView):
    """GET /api/match/conversations/ - List all chat rooms with unread count & quota."""
    permission_classes = [IsActiveMember]

    def get(self, request):
        user = request.user
        convs = Conversation.objects.select_related('user1__profile', 'user2__profile').filter(
            Q(user1=user) | Q(user2=user)
        )
        blocked = _blocked_user_ids(user)
        result = []
        for conv in convs:
            other = conv.user2 if conv.user1_id == user.id else conv.user1
            if other.id in blocked:
                continue
            other_profile = getattr(other, 'profile', None)
            last_msg = conv.messages.order_by('-created_at').first()
            unread = conv.messages.filter(is_read=False).exclude(sender=user).count()
            avatar_url = None
            if other_profile:
                photo = other_profile.photos.filter(moderation_status='approved', is_primary=True).first() or (
                    other_profile.photos.filter(moderation_status='approved').first()
                )
                if photo and photo.image:
                    avatar_url = request.build_absolute_uri(photo.image.url)
            quota = _chat_quota(user, conv)
            result.append({
                'conversation_id': conv.id,
                'other_user_id': other.id,
                'profile_id': other_profile.id if other_profile else None,
                'profile_code': other_profile.profile_code if other_profile else '',
                'full_name': other_profile.full_name if other_profile else other.username,
                'city': other_profile.city if other_profile else '',
                'is_verified': other.is_verified,
                'avatar_url': avatar_url,
                'last_message': last_msg.body if last_msg else '',
                'last_message_at': last_msg.created_at if last_msg else conv.updated_at,
                'unread_count': unread,
                'quota': quota,
            })
        return Response(result)


class ConversationMessagesView(APIView):
    """GET/POST /api/match/conversations/<user_id>/messages/ - Read or send chat messages."""
    permission_classes = [IsActiveMember]

    def get(self, request, user_id):
        other = get_object_or_404(User, id=user_id)
        if not _is_accepted_pair(request.user, other):
            return Response({'detail': 'Chat is only available for mutually accepted matches.'}, status=status.HTTP_403_FORBIDDEN)
        conv, _ = Conversation.get_or_create_pair(request.user, other)
        conv.messages.filter(is_read=False).exclude(sender=request.user).update(is_read=True)
        msgs = conv.messages.select_related('sender__profile').all()
        return Response({
            'messages': MessageSerializer(msgs, many=True).data,
            'quota': _chat_quota(request.user, conv),
        })

    def post(self, request, user_id):
        other = get_object_or_404(User, id=user_id, is_active=True, is_suspended=False)
        if Block.objects.filter(
            Q(blocker=request.user, blocked=other) | Q(blocker=other, blocked=request.user)
        ).exists():
            return Response({'detail': 'Messaging is blocked between these accounts.'}, status=status.HTTP_403_FORBIDDEN)
        if not _is_accepted_pair(request.user, other):
            return Response({'detail': 'Accept an interest first to start chatting.'}, status=status.HTTP_403_FORBIDDEN)

        conv, _ = Conversation.get_or_create_pair(request.user, other)
        quota = _chat_quota(request.user, conv)
        if quota['locked']:
            return Response(
                {
                    'detail': f'You have used all {FREE_MESSAGE_LIMIT} free messages in this chat. Upgrade to a membership plan (starting at ₹1) to continue messaging.',
                    'code': 'premium_required',
                    'quota': quota,
                },
                status=status.HTTP_402_PAYMENT_REQUIRED,
            )

        body = str(request.data.get('body', '')).strip()
        if not body:
            return Response({'detail': 'Message cannot be empty.'}, status=status.HTTP_400_BAD_REQUEST)
        if len(body) > 2000:
            return Response({'detail': 'Message must be under 2000 characters.'}, status=status.HTTP_400_BAD_REQUEST)

        msg = Message.objects.create(conversation=conv, sender=request.user, body=body)
        conv.save(update_fields=['updated_at'])

        sender_name = getattr(getattr(request.user, 'profile', None), 'full_name', request.user.username)
        Notification.objects.create(
            user=other,
            category='message',
            title=f'New message from {sender_name}',
            body=body[:100],
            link=f'/messages?user={request.user.id}',
        )
        data = MessageSerializer(msg).data
        data['quota'] = _chat_quota(request.user, conv)
        return Response(data, status=status.HTTP_201_CREATED)


# ---------------------------------------------------------------------------
# Notifications & Profile View History
# ---------------------------------------------------------------------------

class NotificationListView(APIView):
    """GET /api/match/notifications/ - Fetch latest 50 notifications for current user."""
    permission_classes = [IsActiveMember]

    def get(self, request):
        items = Notification.objects.filter(user=request.user)[:50]
        return Response(NotificationSerializer(items, many=True).data)


class MarkNotificationsReadView(APIView):
    """POST /api/match/notifications/mark-read/ - Mark one or all notifications as read."""
    permission_classes = [IsActiveMember]

    def post(self, request):
        notif_id = request.data.get('id')
        if notif_id:
            Notification.objects.filter(user=request.user, id=notif_id).update(is_read=True)
        else:
            Notification.objects.filter(user=request.user, is_read=False).update(is_read=True)
        return Response({'message': 'Notifications marked as read.'})


class ProfileViewersView(APIView):
    """GET /api/match/views/ - List members who recently visited my profile."""
    permission_classes = [IsActiveMember]

    def get(self, request):
        views = ProfileView.objects.select_related('viewer__profile').filter(viewed=request.user).order_by('-created_at')
        seen = set()
        profiles = []
        timestamps = {}
        for v in views:
            if v.viewer_id in seen or v.viewer.is_suspended or not v.viewer.is_active:
                continue
            prof = getattr(v.viewer, 'profile', None)
            if not prof or prof.approval_status != 'approved':
                continue
            seen.add(v.viewer_id)
            profiles.append(prof)
            timestamps[v.viewer_id] = v.created_at
            if len(profiles) >= 24:
                break
        ctx = build_relationship_context(request, [p.user_id for p in profiles])
        data = PublicProfileCardSerializer(profiles, many=True, context=ctx).data
        for item in data:
            item['viewed_at'] = timestamps.get(item['user_id'])
        return Response(data)
