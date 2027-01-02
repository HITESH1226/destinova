"""Database tables for Member Profiles, Uploaded Photos, and Partner Preferences."""
from datetime import date
from django.conf import settings
from django.db import models


class Profile(models.Model):
    """Full matrimony biodata for one user (1-to-1 link with accounts.User)."""

    # Dropdown choices shown in profile forms
    GENDER_CHOICES = [('male', 'Male'), ('female', 'Female'), ('other', 'Other')]
    MARITAL_CHOICES = [
        ('never_married', 'Never Married'),
        ('divorced', 'Divorced'),
        ('widowed', 'Widowed'),
        ('awaiting_divorce', 'Awaiting Divorce'),
    ]
    FAMILY_TYPE_CHOICES = [('nuclear', 'Nuclear'), ('joint', 'Joint')]
    FAMILY_VALUES_CHOICES = [
        ('traditional', 'Traditional'),
        ('moderate', 'Moderate'),
        ('liberal', 'Liberal'),
    ]
    DIET_CHOICES = [
        ('vegetarian', 'Vegetarian'),
        ('non_vegetarian', 'Non-Vegetarian'),
        ('eggetarian', 'Eggetarian'),
        ('vegan', 'Vegan'),
        ('jain', 'Jain'),
    ]
    HABIT_CHOICES = [('no', 'No'), ('occasionally', 'Occasionally'), ('yes', 'Yes')]
    MANGLIK_CHOICES = [
        ('no', 'No'),
        ('yes', 'Yes'),
        ('anshik', 'Anshik'),
        ('dont_know', "Don't Know"),
    ]
    PHOTO_PRIVACY_CHOICES = [('all', 'Visible to all members'), ('accepted', 'Only accepted matches')]
    CONTACT_PRIVACY_CHOICES = [
        ('accepted', 'Accepted matches'),
        ('premium', 'Premium members with unlock'),
        ('hidden', 'Hidden'),
    ]
    APPROVAL_CHOICES = [
        ('pending', 'Pending Review'),
        ('approved', 'Approved'),
        ('rejected', 'Rejected'),
    ]

    # Link to the login account (one user has one profile)
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='profile')
    # Friendly ID like DST-1001, auto-created on first save
    profile_code = models.CharField(max_length=16, unique=True, blank=True)

    # Basic details
    full_name = models.CharField(max_length=120)
    gender = models.CharField(max_length=12, choices=GENDER_CHOICES)
    date_of_birth = models.DateField(null=True, blank=True)
    height_cm = models.PositiveSmallIntegerField(null=True, blank=True)
    marital_status = models.CharField(max_length=24, choices=MARITAL_CHOICES, default='never_married')
    mother_tongue = models.CharField(max_length=60, blank=True)

    # Community & Background
    religion = models.CharField(max_length=60, blank=True)
    community = models.CharField(max_length=80, blank=True)
    sub_community = models.CharField(max_length=80, blank=True)
    gotra = models.CharField(max_length=60, blank=True)
    manglik = models.CharField(max_length=16, choices=MANGLIK_CHOICES, default='dont_know')

    # Location
    country = models.CharField(max_length=60, default='India')
    state = models.CharField(max_length=80, blank=True)
    city = models.CharField(max_length=80, blank=True)
    citizenship = models.CharField(max_length=60, default='India')

    # Education & Career
    education = models.CharField(max_length=100, blank=True)
    education_detail = models.CharField(max_length=160, blank=True)
    profession = models.CharField(max_length=120, blank=True)
    company = models.CharField(max_length=120, blank=True)
    annual_income_lpa = models.DecimalField(max_digits=7, decimal_places=2, null=True, blank=True)

    # Family
    family_type = models.CharField(max_length=20, choices=FAMILY_TYPE_CHOICES, blank=True)
    family_values = models.CharField(max_length=20, choices=FAMILY_VALUES_CHOICES, blank=True)
    father_occupation = models.CharField(max_length=100, blank=True)
    mother_occupation = models.CharField(max_length=100, blank=True)
    siblings_count = models.PositiveSmallIntegerField(null=True, blank=True)
    family_location = models.CharField(max_length=100, blank=True)

    # Lifestyle & Bio
    diet = models.CharField(max_length=20, choices=DIET_CHOICES, blank=True)
    smoking = models.CharField(max_length=16, choices=HABIT_CHOICES, default='no')
    drinking = models.CharField(max_length=16, choices=HABIT_CHOICES, default='no')
    hobbies = models.CharField(max_length=240, blank=True)
    about_me = models.TextField(blank=True)

    # Horoscope (optional)
    birth_time = models.CharField(max_length=20, blank=True)
    birth_place = models.CharField(max_length=100, blank=True)
    rashi = models.CharField(max_length=40, blank=True)
    nakshatra = models.CharField(max_length=50, blank=True)

    # Privacy & Moderation
    photo_privacy = models.CharField(max_length=16, choices=PHOTO_PRIVACY_CHOICES, default='all')
    contact_privacy = models.CharField(max_length=16, choices=CONTACT_PRIVACY_CHOICES, default='accepted')
    is_hidden = models.BooleanField(default=False)
    approval_status = models.CharField(max_length=16, choices=APPROVAL_CHOICES, default='pending')
    rejection_reason = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def save(self, *args, **kwargs):
        """Save the profile and auto-generate a code like DST-1001 on first save."""
        super().save(*args, **kwargs)
        if not self.profile_code:
            self.profile_code = f'DST-{1000 + self.pk}'
            super().save(update_fields=['profile_code'])

    @property
    def age(self):
        """Calculate age in full years from date_of_birth."""
        if not self.date_of_birth:
            return None
        today = date.today()
        years = today.year - self.date_of_birth.year
        # Subtract 1 if this year's birthday hasn't happened yet
        if (today.month, today.day) < (self.date_of_birth.month, self.date_of_birth.day):
            years -= 1
        return years

    @property
    def completeness_score(self):
        """Return 0-100% score showing how much of the profile is filled out."""
        checks = [
            bool(self.full_name),
            bool(self.date_of_birth),
            bool(self.height_cm),
            bool(self.mother_tongue),
            bool(self.religion),
            bool(self.city),
            bool(self.education),
            bool(self.profession),
            self.annual_income_lpa is not None,
            bool(self.family_type),
            bool(self.diet),
            bool(self.about_me and len(self.about_me.strip()) >= 20),
            bool(self.hobbies),
            bool(self.community),
            self.photos.exists(),
        ]
        return round((sum(checks) / len(checks)) * 100)

    def __str__(self):
        return f"{self.profile_code or 'NEW'} - {self.full_name}"


class ProfilePhoto(models.Model):
    """Photo uploaded by a member; Admin approves it before others can see it."""
    MODERATION_CHOICES = [
        ('pending', 'Pending'),
        ('approved', 'Approved'),
        ('rejected', 'Rejected'),
    ]

    profile = models.ForeignKey(Profile, on_delete=models.CASCADE, related_name='photos')
    image = models.ImageField(upload_to='profile_photos/%Y/%m/')
    is_primary = models.BooleanField(default=False)
    moderation_status = models.CharField(max_length=16, choices=MODERATION_CHOICES, default='pending')
    rejection_reason = models.TextField(blank=True)
    uploaded_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-is_primary', '-uploaded_at']

    def __str__(self):
        return f"Photo #{self.pk} for {self.profile.profile_code} ({self.moderation_status})"


class PartnerPreference(models.Model):
    """Stores what kind of partner a member is looking for (used for match score)."""
    GENDER_CHOICES = [('female', 'Female'), ('male', 'Male'), ('any', 'Any')]

    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='partner_preference')
    preferred_gender = models.CharField(max_length=12, choices=GENDER_CHOICES, default='any')
    min_age = models.PositiveSmallIntegerField(default=21)
    max_age = models.PositiveSmallIntegerField(default=35)
    min_height_cm = models.PositiveSmallIntegerField(default=150)
    max_height_cm = models.PositiveSmallIntegerField(default=195)
    marital_statuses = models.CharField(max_length=120, blank=True, default='never_married')
    religions = models.CharField(max_length=200, blank=True)
    communities = models.CharField(max_length=200, blank=True)
    mother_tongues = models.CharField(max_length=200, blank=True)
    preferred_countries = models.CharField(max_length=200, blank=True, default='India')
    preferred_cities = models.CharField(max_length=200, blank=True)
    preferred_education = models.CharField(max_length=200, blank=True)
    min_income_lpa = models.DecimalField(max_digits=7, decimal_places=2, null=True, blank=True)
    diet_preferences = models.CharField(max_length=120, blank=True)
    notes = models.TextField(blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"Preferences for {self.user.email}"
