"""Serializers for profiles, uploaded photos, privacy checks, and partner preferences."""
from PIL import Image
from rest_framework import serializers
from accounts.serializers import validate_adult_dob
from .matching import compute_match_score
from .models import PartnerPreference, Profile, ProfilePhoto


def validate_image_file(file_obj):
    """Ensure uploaded photo is <= 5 MB, JPG/PNG/WEBP, and a real image file."""
    if file_obj.size > 5 * 1024 * 1024:
        raise serializers.ValidationError('Image file must be 5 MB or smaller.')
    allowed_exts = ('.jpg', '.jpeg', '.png', '.webp')
    if not file_obj.name.lower().endswith(allowed_exts):
        raise serializers.ValidationError('Only JPG, JPEG, PNG, and WEBP images are allowed.')
    try:
        img = Image.open(file_obj)
        img.verify()      # Rejects fake/corrupted image files
        file_obj.seek(0)  # Reset file pointer so Django can save it
    except Exception as exc:
        raise serializers.ValidationError('Uploaded file is not a valid image.') from exc
    return file_obj


class ProfilePhotoSerializer(serializers.ModelSerializer):
    """Formats a single uploaded photo with its full URL."""
    url = serializers.SerializerMethodField()

    class Meta:
        model = ProfilePhoto
        fields = ['id', 'url', 'is_primary', 'moderation_status', 'rejection_reason', 'uploaded_at']
        read_only_fields = ['id', 'url', 'moderation_status', 'rejection_reason', 'uploaded_at']

    def get_url(self, obj):
        request = self.context.get('request')
        if not obj.image:
            return None
        return request.build_absolute_uri(obj.image.url) if request else obj.image.url


class PartnerPreferenceSerializer(serializers.ModelSerializer):
    """Read/write serializer for a member's partner preferences."""

    class Meta:
        model = PartnerPreference
        exclude = ['user']


class MyProfileSerializer(serializers.ModelSerializer):
    """Full profile serializer used when a member views or edits their own profile."""
    age = serializers.IntegerField(read_only=True)
    completeness_score = serializers.IntegerField(read_only=True)
    photos = ProfilePhotoSerializer(many=True, read_only=True)
    email = serializers.EmailField(source='user.email', read_only=True)
    phone = serializers.CharField(source='user.phone', read_only=True)
    is_verified = serializers.BooleanField(source='user.is_verified', read_only=True)
    profile_created_by = serializers.CharField(source='user.profile_created_by', read_only=True)

    class Meta:
        model = Profile
        exclude = ['user']
        read_only_fields = [
            'id', 'profile_code', 'approval_status', 'rejection_reason',
            'created_at', 'updated_at', 'age', 'completeness_score', 'photos',
        ]

    def validate_date_of_birth(self, value):
        return validate_adult_dob(value)


class PublicProfileCardSerializer(serializers.ModelSerializer):
    """Card data shown on Discover, Dashboard, and search results (hides private contacts)."""
    user_id = serializers.IntegerField(source='user.id', read_only=True)
    age = serializers.IntegerField(read_only=True)
    is_verified = serializers.BooleanField(source='user.is_verified', read_only=True)
    last_active_at = serializers.DateTimeField(source='user.last_active_at', read_only=True)
    profile_created_by = serializers.CharField(source='user.profile_created_by', read_only=True)
    avatar_url = serializers.SerializerMethodField()
    photos_locked = serializers.SerializerMethodField()
    match_score = serializers.SerializerMethodField()
    relationship = serializers.SerializerMethodField()

    class Meta:
        model = Profile
        fields = [
            'id', 'user_id', 'profile_code', 'full_name', 'gender', 'age', 'height_cm',
            'marital_status', 'mother_tongue', 'religion', 'community',
            'country', 'state', 'city', 'education', 'profession',
            'annual_income_lpa', 'diet', 'about_me', 'photo_privacy',
            'is_verified', 'last_active_at', 'profile_created_by',
            'avatar_url', 'photos_locked', 'match_score', 'relationship',
        ]

    def _is_accepted_match(self, obj):
        accepted_ids = self.context.get('accepted_user_ids', set())
        return obj.user_id in accepted_ids

    def _can_view_photos(self, obj):
        """Check photo privacy: owner, admin, 'all', or accepted match can view."""
        request = self.context.get('request')
        viewer = getattr(request, 'user', None)
        if not viewer or not viewer.is_authenticated:
            return obj.photo_privacy == 'all'
        if viewer.id == obj.user_id or viewer.is_admin_role:
            return True
        if obj.photo_privacy == 'all':
            return True
        return self._is_accepted_match(obj)

    def get_photos_locked(self, obj):
        return not self._can_view_photos(obj)

    def get_avatar_url(self, obj):
        """Return the primary approved photo (or first approved photo)."""
        if not self._can_view_photos(obj):
            return None
        request = self.context.get('request')
        photo = None
        for p in obj.photos.all():
            if p.moderation_status == 'approved' and p.is_primary:
                photo = p
                break
        if not photo:
            for p in obj.photos.all():
                if p.moderation_status == 'approved':
                    photo = p
                    break
        if not photo or not photo.image:
            return None
        return request.build_absolute_uri(photo.image.url) if request else photo.image.url

    def get_match_score(self, obj):
        request = self.context.get('request')
        if not request or not request.user.is_authenticated:
            return None
        return compute_match_score(request.user, obj)['score']

    def get_relationship(self, obj):
        sent_map = self.context.get('sent_interests', {})
        recv_map = self.context.get('received_interests', {})
        shortlisted = self.context.get('shortlisted_ids', set())
        ignored = self.context.get('ignored_ids', set())
        blocked = self.context.get('blocked_ids', set())
        accepted = self.context.get('accepted_user_ids', set())

        sent = sent_map.get(obj.user_id)
        recv = recv_map.get(obj.user_id)
        return {
            'is_accepted': obj.user_id in accepted,
            'sent_interest': {'id': sent.id, 'status': sent.status} if sent else None,
            'received_interest': {'id': recv.id, 'status': recv.status} if recv else None,
            'is_shortlisted': obj.user_id in shortlisted,
            'is_ignored': obj.user_id in ignored,
            'is_blocked': obj.user_id in blocked,
        }


class PublicProfileDetailSerializer(PublicProfileCardSerializer):
    """Extended profile data for the full profile page (adds family, horoscope, contact)."""
    photos = serializers.SerializerMethodField()
    match_details = serializers.SerializerMethodField()
    contact_info = serializers.SerializerMethodField()

    class Meta(PublicProfileCardSerializer.Meta):
        fields = PublicProfileCardSerializer.Meta.fields + [
            'sub_community', 'gotra', 'manglik', 'citizenship',
            'education_detail', 'company', 'family_type', 'family_values',
            'father_occupation', 'mother_occupation', 'siblings_count',
            'family_location', 'smoking', 'drinking', 'hobbies',
            'birth_time', 'birth_place', 'rashi', 'nakshatra',
            'contact_privacy', 'approval_status', 'photos',
            'match_details', 'contact_info', 'created_at',
        ]

    def get_photos(self, obj):
        if not self._can_view_photos(obj):
            return []
        approved = [p for p in obj.photos.all() if p.moderation_status == 'approved']
        return ProfilePhotoSerializer(approved, many=True, context=self.context).data

    def get_match_details(self, obj):
        request = self.context.get('request')
        if not request or not request.user.is_authenticated:
            return None
        return compute_match_score(request.user, obj)

    def get_contact_info(self, obj):
        request = self.context.get('request')
        viewer = getattr(request, 'user', None)
        unlocked_ids = self.context.get('unlocked_contact_ids', set())
        is_owner_or_admin = viewer and (viewer.id == obj.user_id or viewer.is_admin_role)
        is_accepted = self._is_accepted_match(obj)

        can_view = False
        reason = 'Send and accept an interest to request contact details.'
        if is_owner_or_admin or obj.user_id in unlocked_ids:
            can_view = True
            reason = ''
        elif obj.contact_privacy == 'hidden':
            reason = 'This member has kept their contact details private.'
        elif obj.contact_privacy == 'accepted':
            can_view = is_accepted
            reason = 'Accepted matches can view or unlock contact details.' if not is_accepted else ''
        elif obj.contact_privacy == 'premium':
            reason = 'Use a membership contact unlock to view phone & email.'

        if can_view:
            return {
                'visible': True,
                'email': obj.user.email,
                'phone': obj.user.phone or 'Not provided',
                'reason': '',
            }
        return {'visible': False, 'email': None, 'phone': None, 'reason': reason}
