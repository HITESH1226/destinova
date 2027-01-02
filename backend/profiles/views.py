"""API views for member profiles, photo uploads, preferences, and viewing other members."""
from django.db.models import Q
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import IsActiveMember
from matchmaking.models import Block, ContactUnlock, IgnoredProfile, Interest, ProfileView, Shortlist
from .models import PartnerPreference, Profile, ProfilePhoto
from .serializers import (
    MyProfileSerializer,
    PartnerPreferenceSerializer,
    ProfilePhotoSerializer,
    PublicProfileDetailSerializer,
    validate_image_file,
)


def build_relationship_context(request, target_user_ids=None):
    """Gather the viewer's interests, shortlists, blocks, and unlocks in one fast batch."""
    user = request.user
    sent_qs = Interest.objects.filter(sender=user)
    recv_qs = Interest.objects.filter(receiver=user)
    if target_user_ids is not None:
        sent_qs = sent_qs.filter(receiver_id__in=target_user_ids)
        recv_qs = recv_qs.filter(sender_id__in=target_user_ids)

    sent_map = {item.receiver_id: item for item in sent_qs}
    recv_map = {item.sender_id: item for item in recv_qs}

    # A match is accepted if either side sent an interest that was accepted
    accepted = set()
    for uid, interest in sent_map.items():
        if interest.status == 'accepted':
            accepted.add(uid)
    for uid, interest in recv_map.items():
        if interest.status == 'accepted':
            accepted.add(uid)

    return {
        'request': request,
        'sent_interests': sent_map,
        'received_interests': recv_map,
        'accepted_user_ids': accepted,
        'shortlisted_ids': set(Shortlist.objects.filter(user=user).values_list('target_id', flat=True)),
        'ignored_ids': set(IgnoredProfile.objects.filter(user=user).values_list('target_id', flat=True)),
        'blocked_ids': set(Block.objects.filter(blocker=user).values_list('blocked_id', flat=True)),
        'unlocked_contact_ids': set(ContactUnlock.objects.filter(user=user).values_list('target_id', flat=True)),
    }


class MyProfileView(APIView):
    """GET/PUT/PATCH /api/profiles/me/ - View or edit the logged-in user's own profile."""

    permission_classes = [IsActiveMember]

    def get(self, request):
        profile, _ = Profile.objects.get_or_create(
            user=request.user,
            defaults={'full_name': request.user.get_full_name() or request.user.username, 'gender': 'other'},
        )
        return Response(MyProfileSerializer(profile, context={'request': request}).data)

    def put(self, request):
        return self._update(request, partial=False)

    def patch(self, request):
        return self._update(request, partial=True)

    def _update(self, request, partial):
        profile, _ = Profile.objects.get_or_create(
            user=request.user,
            defaults={'full_name': request.user.username, 'gender': 'other'},
        )
        serializer = MyProfileSerializer(profile, data=request.data, partial=partial, context={'request': request})
        serializer.is_valid(raise_exception=True)
        instance = serializer.save()
        return Response(MyProfileSerializer(instance, context={'request': request}).data)


class MyPreferencesView(APIView):
    """GET/PUT/PATCH /api/profiles/preferences/ - View or update partner preferences."""

    permission_classes = [IsActiveMember]

    def get(self, request):
        pref, _ = PartnerPreference.objects.get_or_create(user=request.user)
        return Response(PartnerPreferenceSerializer(pref).data)

    def put(self, request):
        return self._save(request, partial=True)

    def patch(self, request):
        return self._save(request, partial=True)

    def _save(self, request, partial):
        pref, _ = PartnerPreference.objects.get_or_create(user=request.user)
        serializer = PartnerPreferenceSerializer(pref, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class PhotoUploadView(APIView):
    """POST /api/profiles/photos/ - Upload a new profile photo (max 6 per user)."""

    permission_classes = [IsActiveMember]
    parser_classes = [MultiPartParser, FormParser]  # Required for file uploads

    def post(self, request):
        profile = get_object_or_404(Profile, user=request.user)
        if profile.photos.count() >= 6:
            return Response({'detail': 'You can upload up to 6 photos.'}, status=status.HTTP_400_BAD_REQUEST)
        image = request.FILES.get('image')
        if not image:
            return Response({'detail': 'Please attach an image file.'}, status=status.HTTP_400_BAD_REQUEST)

        image = validate_image_file(image)
        # First uploaded photo automatically becomes the primary photo
        is_first = not profile.photos.exists()
        photo = ProfilePhoto.objects.create(
            profile=profile,
            image=image,
            is_primary=is_first,
            moderation_status='pending',  # Admin must approve before other members see it
        )
        return Response(
            ProfilePhotoSerializer(photo, context={'request': request}).data,
            status=status.HTTP_201_CREATED,
        )


class PhotoDetailView(APIView):
    """PATCH/DELETE /api/profiles/photos/<id>/ - Set a photo as primary or delete it."""

    permission_classes = [IsActiveMember]

    def patch(self, request, photo_id):
        photo = get_object_or_404(ProfilePhoto, id=photo_id, profile__user=request.user)
        ProfilePhoto.objects.filter(profile=photo.profile).update(is_primary=False)
        photo.is_primary = True
        photo.save(update_fields=['is_primary'])
        return Response(ProfilePhotoSerializer(photo, context={'request': request}).data)

    def delete(self, request, photo_id):
        photo = get_object_or_404(ProfilePhoto, id=photo_id, profile__user=request.user)
        was_primary = photo.is_primary
        profile = photo.profile
        photo.image.delete(save=False)  # Remove file from disk too
        photo.delete()
        # Promote another remaining photo to primary if needed
        if was_primary:
            next_photo = profile.photos.first()
            if next_photo:
                next_photo.is_primary = True
                next_photo.save(update_fields=['is_primary'])
        return Response({'message': 'Photo deleted.'})


class ProfileDetailView(APIView):
    """GET /api/profiles/<id or DST-code>/ - View another member's full profile."""

    permission_classes = [IsActiveMember]

    def get(self, request, profile_id):
        # Accept either numeric database ID (e.g. 5) or profile code (e.g. DST-1005)
        if str(profile_id).isdigit():
            lookup = Q(id=int(profile_id))
        else:
            lookup = Q(profile_code__iexact=str(profile_id))

        profile = get_object_or_404(
            Profile.objects.select_related('user').prefetch_related('photos'),
            lookup,
        )

        # Apply visibility, block, and approval checks when viewing someone else
        if profile.user_id != request.user.id and not request.user.is_admin_role:
            if profile.user.is_suspended or not profile.user.is_active or profile.is_hidden:
                return Response({'detail': 'Profile is unavailable.'}, status=status.HTTP_404_NOT_FOUND)
            if Block.objects.filter(
                Q(blocker=request.user, blocked=profile.user) | Q(blocker=profile.user, blocked=request.user)
            ).exists():
                return Response({'detail': 'Profile is unavailable.'}, status=status.HTTP_403_FORBIDDEN)
            if profile.approval_status != 'approved':
                return Response({'detail': 'Profile is pending review.'}, status=status.HTTP_404_NOT_FOUND)
            ProfileView.objects.create(viewer=request.user, viewed=profile.user)

        ctx = build_relationship_context(request, [profile.user_id])
        return Response(PublicProfileDetailSerializer(profile, context=ctx).data)
