from datetime import date, timedelta
from decimal import Decimal
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from django.utils import timezone

from core.models import Coupon, MembershipPlan, Payment, Subscription, SuccessStory
from matchmaking.models import (
    Conversation,
    Interest,
    Message,
    Notification,
    ProfileView,
    Report,
    Shortlist,
)
from profiles.models import PartnerPreference, Profile

User = get_user_model()


DEMO_PROFILES = [
    {
        'username': 'ananya', 'email': 'ananya@destinova.demo', 'phone': '+91 98201 00101',
        'full_name': 'Ananya Sharma', 'gender': 'female', 'dob': date(1998, 4, 14), 'height_cm': 165,
        'marital_status': 'never_married', 'mother_tongue': 'Hindi', 'religion': 'Hindu', 'community': 'Brahmin',
        'city': 'Mumbai', 'state': 'Maharashtra', 'education': 'M.Des, NID', 'profession': 'Senior Product Designer',
        'company': 'Studio Kavi', 'income': Decimal('22.00'), 'family_type': 'nuclear', 'family_values': 'moderate',
        'diet': 'vegetarian', 'smoking': 'no', 'drinking': 'occasionally', 'hobbies': 'Classical music, sketching, travel, specialty coffee',
        'about_me': 'Warm, curious designer who loves slow Sunday mornings, filter coffee, and thoughtful conversations. Looking for an empathetic partner who values family and personal growth.',
        'is_verified': True, 'approval_status': 'approved',
        'pref': {'preferred_gender': 'male', 'min_age': 26, 'max_age': 33, 'religions': 'Hindu', 'preferred_cities': 'Mumbai, Pune, Bengaluru'},
    },
    {
        'username': 'arjun', 'email': 'arjun@destinova.demo', 'phone': '+91 98201 00102',
        'full_name': 'Arjun Mehta', 'gender': 'male', 'dob': date(1996, 8, 22), 'height_cm': 180,
        'marital_status': 'never_married', 'mother_tongue': 'Hindi', 'religion': 'Hindu', 'community': 'Khatri',
        'city': 'Mumbai', 'state': 'Maharashtra', 'education': 'B.Tech, IIT Bombay', 'profession': 'Engineering Lead',
        'company': 'Clearfin Tech', 'income': Decimal('36.00'), 'family_type': 'nuclear', 'family_values': 'moderate',
        'diet': 'vegetarian', 'smoking': 'no', 'drinking': 'no', 'hobbies': 'Trekking, photography, badminton, cooking',
        'about_me': 'Grounded engineer who believes in kindness, humor, and building a life full of shared adventures. Equally happy hosting family dinners or hiking in Sahyadris.',
        'is_verified': True, 'approval_status': 'approved',
        'pref': {'preferred_gender': 'female', 'min_age': 24, 'max_age': 30, 'religions': 'Hindu', 'preferred_cities': 'Mumbai, Pune'},
    },
    {
        'username': 'meera', 'email': 'meera@destinova.demo', 'phone': '+91 98201 00103',
        'full_name': 'Meera Nair', 'gender': 'female', 'dob': date(1997, 1, 9), 'height_cm': 162,
        'marital_status': 'never_married', 'mother_tongue': 'Malayalam', 'religion': 'Hindu', 'community': 'Nair',
        'city': 'Bengaluru', 'state': 'Karnataka', 'education': 'MBA, IIM Kozhikode', 'profession': 'Strategy Consultant',
        'company': 'Meridian Advisory', 'income': Decimal('28.00'), 'family_type': 'joint', 'family_values': 'moderate',
        'diet': 'eggetarian', 'smoking': 'no', 'drinking': 'no', 'hobbies': 'Reading, Bharatanatyam, gardening, baking',
        'about_me': 'Thoughtful consultant rooted in Kerala traditions with a modern outlook. Enjoy good books, long walks around Indiranagar, and spending holidays with extended family.',
        'is_verified': True, 'approval_status': 'approved',
        'pref': {'preferred_gender': 'male', 'min_age': 27, 'max_age': 34, 'religions': 'Hindu', 'preferred_cities': 'Bengaluru, Kochi, Mumbai'},
    },
    {
        'username': 'rohan', 'email': 'rohan@destinova.demo', 'phone': '+91 98201 00104',
        'full_name': 'Rohan Kulkarni', 'gender': 'male', 'dob': date(1995, 11, 3), 'height_cm': 176,
        'marital_status': 'never_married', 'mother_tongue': 'Marathi', 'religion': 'Hindu', 'community': 'Deshastha',
        'city': 'Pune', 'state': 'Maharashtra', 'education': 'MS Computer Science', 'profession': 'Data Architect',
        'company': 'Gridline Systems', 'income': Decimal('30.00'), 'family_type': 'nuclear', 'family_values': 'traditional',
        'diet': 'vegetarian', 'smoking': 'no', 'drinking': 'no', 'hobbies': 'Tabla, cycling, chess, documentaries',
        'about_me': 'Calm, family-oriented professional who appreciates simplicity and mutual respect. Weekend cyclist and amateur home chef.',
        'is_verified': True, 'approval_status': 'approved',
        'pref': {'preferred_gender': 'female', 'min_age': 24, 'max_age': 31, 'religions': 'Hindu', 'preferred_cities': 'Pune, Mumbai'},
    },
    {
        'username': 'zoya', 'email': 'zoya@destinova.demo', 'phone': '+91 98201 00105',
        'full_name': 'Zoya Siddiqui', 'gender': 'female', 'dob': date(1996, 6, 18), 'height_cm': 166,
        'marital_status': 'never_married', 'mother_tongue': 'Urdu', 'religion': 'Muslim', 'community': 'Sunni',
        'city': 'Hyderabad', 'state': 'Telangana', 'education': 'MBBS, MD', 'profession': 'Pediatrician',
        'company': 'Sunshine Children Hospital', 'income': Decimal('24.00'), 'family_type': 'joint', 'family_values': 'moderate',
        'diet': 'non_vegetarian', 'smoking': 'no', 'drinking': 'no', 'hobbies': 'Calligraphy, volunteering, travel, poetry',
        'about_me': 'Compassionate pediatrician who cherishes family warmth, honesty, and a calm home. Hoping to meet someone kind, ambitious, and grounded.',
        'is_verified': True, 'approval_status': 'approved',
        'pref': {'preferred_gender': 'male', 'min_age': 27, 'max_age': 35, 'religions': 'Muslim', 'preferred_cities': 'Hyderabad, Bengaluru, Mumbai'},
    },
    {
        'username': 'farhan', 'email': 'farhan@destinova.demo', 'phone': '+91 98201 00106',
        'full_name': 'Farhan Qureshi', 'gender': 'male', 'dob': date(1994, 9, 27), 'height_cm': 182,
        'marital_status': 'never_married', 'mother_tongue': 'Urdu', 'religion': 'Muslim', 'community': 'Sunni',
        'city': 'Hyderabad', 'state': 'Telangana', 'education': 'B.Arch, SPA Delhi', 'profession': 'Principal Architect',
        'company': 'Qureshi Design Lab', 'income': Decimal('26.00'), 'family_type': 'joint', 'family_values': 'moderate',
        'diet': 'non_vegetarian', 'smoking': 'no', 'drinking': 'no', 'hobbies': 'Architecture walks, sketching, cricket, chai',
        'about_me': 'Creative architect fascinated by heritage spaces and mindful living. Looking for a warm partner to build a joyful, supportive home.',
        'is_verified': True, 'approval_status': 'approved',
        'pref': {'preferred_gender': 'female', 'min_age': 24, 'max_age': 31, 'religions': 'Muslim', 'preferred_cities': 'Hyderabad, Delhi, Mumbai'},
    },
    {
        'username': 'harpreet', 'email': 'harpreet@destinova.demo', 'phone': '+91 98201 00107',
        'full_name': 'Harpreet Kaur Gill', 'gender': 'female', 'dob': date(1997, 12, 5), 'height_cm': 168,
        'marital_status': 'never_married', 'mother_tongue': 'Punjabi', 'religion': 'Sikh', 'community': 'Jat Sikh',
        'city': 'Chandigarh', 'state': 'Punjab', 'education': 'CA', 'profession': 'Finance Manager',
        'company': 'Northstar Foods', 'income': Decimal('21.00'), 'family_type': 'joint', 'family_values': 'moderate',
        'diet': 'vegetarian', 'smoking': 'no', 'drinking': 'no', 'hobbies': 'Folk music, pilates, baking, road trips',
        'about_me': 'Cheerful, independent Chartered Accountant who enjoys close-knit family evenings and spontaneous weekend drives to the hills.',
        'is_verified': True, 'approval_status': 'approved',
        'pref': {'preferred_gender': 'male', 'min_age': 26, 'max_age': 33, 'religions': 'Sikh', 'preferred_cities': 'Chandigarh, Delhi, Gurugram'},
    },
    {
        'username': 'kabir', 'email': 'kabir@destinova.demo', 'phone': '+91 98201 00108',
        'full_name': 'Kabir Singh Ahluwalia', 'gender': 'male', 'dob': date(1995, 2, 16), 'height_cm': 184,
        'marital_status': 'never_married', 'mother_tongue': 'Punjabi', 'religion': 'Sikh', 'community': 'Khatri Sikh',
        'city': 'New Delhi', 'state': 'Delhi', 'education': 'MBA, ISB Hyderabad', 'profession': 'Product Director',
        'company': 'LoomCart', 'income': Decimal('42.00'), 'family_type': 'nuclear', 'family_values': 'liberal',
        'diet': 'non_vegetarian', 'smoking': 'no', 'drinking': 'occasionally', 'hobbies': 'Tennis, jazz, culinary exploration, running',
        'about_me': 'Ambitious yet laid-back leader who values authenticity, humor, and shared curiosity. Looking for a true teammate in life.',
        'is_verified': True, 'approval_status': 'approved',
        'pref': {'preferred_gender': 'female', 'min_age': 24, 'max_age': 31, 'religions': 'Sikh, Hindu', 'preferred_cities': 'New Delhi, Chandigarh, Mumbai'},
    },
    {
        'username': 'diya', 'email': 'diya@destinova.demo', 'phone': '+91 98201 00109',
        'full_name': 'Diya D’Souza', 'gender': 'female', 'dob': date(1996, 3, 29), 'height_cm': 164,
        'marital_status': 'never_married', 'mother_tongue': 'English', 'religion': 'Christian', 'community': 'Roman Catholic',
        'city': 'Bengaluru', 'state': 'Karnataka', 'education': 'M.Sc Psychology', 'profession': 'Clinical Psychologist',
        'company': 'Mindbridge Wellness', 'income': Decimal('18.00'), 'family_type': 'nuclear', 'family_values': 'liberal',
        'diet': 'non_vegetarian', 'smoking': 'no', 'drinking': 'occasionally', 'hobbies': 'Acoustic guitar, hiking, indie cinema, dogs',
        'about_me': 'Empathetic listener and music lover who cherishes kindness, emotional maturity, and slow coastal vacations.',
        'is_verified': False, 'approval_status': 'approved',
        'pref': {'preferred_gender': 'male', 'min_age': 26, 'max_age': 34, 'religions': 'Christian, Any', 'preferred_cities': 'Bengaluru, Mumbai, Goa'},
    },
    {
        'username': 'dev', 'email': 'dev@destinova.demo', 'phone': '+91 98201 00110',
        'full_name': 'Dev Patel', 'gender': 'male', 'dob': date(1994, 7, 11), 'height_cm': 178,
        'marital_status': 'never_married', 'mother_tongue': 'Gujarati', 'religion': 'Hindu', 'community': 'Patel',
        'city': 'Ahmedabad', 'state': 'Gujarat', 'education': 'MBA Finance', 'profession': 'Operations Director',
        'company': 'Patel Precision', 'income': Decimal('34.00'), 'family_type': 'joint', 'family_values': 'traditional',
        'diet': 'jain', 'smoking': 'no', 'drinking': 'no', 'hobbies': 'Cricket, travel, philanthropy, financial markets',
        'about_me': 'Family business leader who balances ambition with deep gratitude for family bonds. Enjoys travel and community initiatives.',
        'is_verified': True, 'approval_status': 'approved',
        'pref': {'preferred_gender': 'female', 'min_age': 24, 'max_age': 30, 'religions': 'Hindu, Jain', 'preferred_cities': 'Ahmedabad, Mumbai, Surat'},
    },
    {
        'username': 'nisha', 'email': 'nisha@destinova.demo', 'phone': '+91 98201 00111',
        'full_name': 'Nisha Verma', 'gender': 'female', 'dob': date(1998, 10, 21), 'height_cm': 161,
        'marital_status': 'never_married', 'mother_tongue': 'Hindi', 'religion': 'Hindu', 'community': 'Kayastha',
        'city': 'Jaipur', 'state': 'Rajasthan', 'education': 'M.Tech AI', 'profession': 'ML Engineer',
        'company': 'PulseAI', 'income': Decimal('25.00'), 'family_type': 'nuclear', 'family_values': 'moderate',
        'diet': 'vegetarian', 'smoking': 'no', 'drinking': 'no', 'hobbies': 'Painting, yoga, podcasts, heritage travel',
        'about_me': 'Newly joined member eager to meet a compassionate, intellectual partner with a balanced outlook on career and home.',
        'is_verified': False, 'approval_status': 'pending',
        'pref': {'preferred_gender': 'male', 'min_age': 26, 'max_age': 32, 'religions': 'Hindu', 'preferred_cities': 'Jaipur, Delhi, Bengaluru'},
    },
    {
        'username': 'vikram', 'email': 'vikram@destinova.demo', 'phone': '+91 98201 00112',
        'full_name': 'Vikramaditya Rao', 'gender': 'male', 'dob': date(1993, 5, 8), 'height_cm': 181,
        'marital_status': 'divorced', 'mother_tongue': 'Telugu', 'religion': 'Hindu', 'community': 'Kamma',
        'city': 'Chennai', 'state': 'Tamil Nadu', 'education': 'MS Industrial Engg', 'profession': 'Supply Chain Head',
        'company': 'Bayline Logistics', 'income': Decimal('38.00'), 'family_type': 'nuclear', 'family_values': 'moderate',
        'diet': 'eggetarian', 'smoking': 'no', 'drinking': 'occasionally', 'hobbies': 'Sailing, history books, running, filter coffee',
        'about_me': 'Mature, thoughtful professional ready for a meaningful second chapter built on transparency, trust, and shared laughter.',
        'is_verified': False, 'approval_status': 'pending',
        'pref': {'preferred_gender': 'female', 'min_age': 25, 'max_age': 34, 'religions': 'Hindu', 'preferred_cities': 'Chennai, Hyderabad, Bengaluru'},
    },
]


class Command(BaseCommand):
    help = 'Seed Destinova with demo admin, members, plans, stories, interests, and reports.'

    def handle(self, *args, **options):
        now = timezone.now()

        # Admin account
        admin_user, created = User.objects.get_or_create(
            email='admin@destinova.demo',
            defaults={
                'username': 'admin',
                'role': 'admin',
                'is_staff': True,
                'is_superuser': True,
                'is_verified': True,
                'phone': '+91 98000 00000',
            },
        )
        if created:
            admin_user.set_password('Admin@1234')
            admin_user.save()
        Profile.objects.get_or_create(
            user=admin_user,
            defaults={'full_name': 'Destinova Administrator', 'gender': 'other', 'city': 'Mumbai', 'approval_status': 'approved'},
        )

        # Plans
        plans_data = [
            {
                'name': 'Silver', 'slug': 'silver', 'price_inr': Decimal('1.00'), 'duration_days': 90,
                'contact_unlocks': 15, 'max_daily_interests': 20, 'is_featured': False,
                'features': ['₹1 starter plan (all-inclusive)', '15 verified contact unlocks', 'Up to 20 daily interests', 'Unlimited chat with matches'],
            },
            {
                'name': 'Gold', 'slug': 'gold', 'price_inr': Decimal('2999.00'), 'duration_days': 180,
                'contact_unlocks': 45, 'max_daily_interests': 50, 'is_featured': True,
                'features': ['45 verified contact unlocks', 'Profile highlight in search', 'See who viewed your profile', 'Unlimited chat with matches'],
            },
            {
                'name': 'Platinum', 'slug': 'platinum', 'price_inr': Decimal('4999.00'), 'duration_days': 365,
                'contact_unlocks': 120, 'max_daily_interests': 100, 'is_featured': False,
                'features': ['120 verified contact unlocks', 'Top featured match placement', 'Dedicated relationship advisor', 'Verified badge fast-track'],
            },
        ]
        plans = {}
        for pdata in plans_data:
            plan, _ = MembershipPlan.objects.update_or_create(slug=pdata['slug'], defaults=pdata)
            plans[pdata['slug']] = plan

        # Success stories
        stories_data = [
            {
                'couple_name': 'Priya & Siddharth', 'city': 'Mumbai', 'marriage_date': date(2025, 11, 22),
                'quote': 'We matched on shared family values and a love for Sunday treks.',
                'story': 'After a mutual interest acceptance, our first conversation lasted four hours. Six months later both families met over dinner in Bandra and knew instantly it felt like home.',
                'photo': 'stories/story-priya-siddharth.jpg',
            },
            {
                'couple_name': 'Aisha & Omar', 'city': 'Hyderabad', 'marriage_date': date(2026, 2, 14),
                'quote': 'Verified profiles made both of us—and our parents—feel completely at ease.',
                'story': 'Destinova let our families review compatibility respectfully without rushing anything. By the time we met over Irani chai, it felt like catching up with an old friend.',
                'photo': 'stories/story-aisha-omar.jpg',
            },
            {
                'couple_name': 'Simran & Gurpreet', 'city': 'Chandigarh', 'marriage_date': date(2026, 5, 9),
                'quote': 'Simple, dignified, and genuinely focused on lifelong companionship.',
                'story': 'We appreciated the calm design and honest partner preferences. Within three weeks we found a connection that felt effortless.',
                'photo': 'stories/story-simran-gurpreet.jpg',
            },
        ]
        for sdata in stories_data:
            photo_path = sdata.pop('photo', None)
            story_obj, _ = SuccessStory.objects.get_or_create(couple_name=sdata['couple_name'], defaults=sdata)
            if photo_path and not story_obj.photo:
                story_obj.photo = photo_path
                story_obj.save(update_fields=['photo'])

        # Users & Profiles
        users = {}
        for data in DEMO_PROFILES:
            user, created = User.objects.get_or_create(
                email=data['email'],
                defaults={
                    'username': data['username'],
                    'phone': data['phone'],
                    'role': 'user',
                    'is_verified': data['is_verified'],
                    'last_active_at': now - timedelta(hours=2),
                },
            )
            if created:
                user.set_password('Demo@1234')
                user.save()
            users[data['username']] = user

            Profile.objects.update_or_create(
                user=user,
                defaults={
                    'full_name': data['full_name'],
                    'gender': data['gender'],
                    'date_of_birth': data['dob'],
                    'height_cm': data['height_cm'],
                    'marital_status': data['marital_status'],
                    'mother_tongue': data['mother_tongue'],
                    'religion': data['religion'],
                    'community': data['community'],
                    'city': data['city'],
                    'state': data['state'],
                    'country': 'India',
                    'education': data['education'],
                    'profession': data['profession'],
                    'company': data['company'],
                    'annual_income_lpa': data['income'],
                    'family_type': data['family_type'],
                    'family_values': data['family_values'],
                    'diet': data['diet'],
                    'smoking': data['smoking'],
                    'drinking': data['drinking'],
                    'hobbies': data['hobbies'],
                    'about_me': data['about_me'],
                    'approval_status': data['approval_status'],
                },
            )
            PartnerPreference.objects.update_or_create(user=user, defaults=data['pref'])

        # Sample accepted match & conversation between Ananya and Arjun
        ananya = users['ananya']
        arjun = users['arjun']
        rohan = users['rohan']
        dev = users['dev']
        meera = users['meera']

        Interest.objects.get_or_create(
            sender=arjun, receiver=ananya,
            defaults={'message': 'Hi Ananya! Loved your note about filter coffee and slow Sundays. Would love to connect.', 'status': 'accepted'},
        )
        Interest.objects.get_or_create(
            sender=rohan, receiver=ananya,
            defaults={'message': 'Hello Ananya, our families live nearby in Maharashtra and I admire your design work.', 'status': 'pending'},
        )
        Interest.objects.get_or_create(
            sender=ananya, receiver=dev,
            defaults={'message': 'Hi Dev, would be glad to get to know you and your family better.', 'status': 'pending'},
        )
        Interest.objects.get_or_create(
            sender=arjun, receiver=meera,
            defaults={'message': 'Hi Meera, wonderful profile! Wishing you a great week ahead.', 'status': 'pending'},
        )

        conv, _ = Conversation.get_or_create_pair(ananya, arjun)
        if not conv.messages.exists():
            Message.objects.create(conversation=conv, sender=arjun, body='Hi Ananya! Thank you for accepting my interest. How has your week been?', is_read=True)
            Message.objects.create(conversation=conv, sender=ananya, body='Hi Arjun! It has been lovely—just wrapped a design sprint. Do you have any favourite trails in the Sahyadris?', is_read=True)
            Message.objects.create(conversation=conv, sender=arjun, body='Rajmachi and Kalsubai are favourites! Would love to hear about your sketching too.', is_read=False)

        Shortlist.objects.get_or_create(user=ananya, target=rohan)
        kabir = users['kabir']
        ProfileView.objects.get_or_create(viewer=rohan, viewed=ananya)
        ProfileView.objects.get_or_create(viewer=arjun, viewed=ananya)
        ProfileView.objects.get_or_create(viewer=kabir, viewed=ananya)

        # Notifications
        if not Notification.objects.filter(user=ananya).exists():
            Notification.objects.create(user=ananya, category='match', title='It’s a Mutual Match!', body='Arjun Mehta accepted your interest. Start chatting now.', link='/messages')
            Notification.objects.create(user=ananya, category='interest', title='New Interest Received', body='Rohan Kulkarni expressed interest in your profile.', link='/interests')
            Notification.objects.create(user=ananya, category='message', title='New message from Arjun Mehta', body='Rajmachi and Kalsubai are favourites!', link='/messages')

        # Promo Coupons
        Coupon.objects.get_or_create(
            code='WELCOME10',
            defaults={'description': '10% off your first membership plan', 'discount_percent': 10, 'max_uses': 500},
        )
        Coupon.objects.get_or_create(
            code='LOVE20',
            defaults={'description': '20% seasonal celebration discount', 'discount_percent': 20, 'max_uses': 200},
        )

        # Sample subscriptions & SQLite Payment ledger rows
        if not Subscription.objects.filter(user=arjun).exists():
            sub_arjun = Subscription.objects.create(
                user=arjun, plan=plans['gold'], amount_paid=Decimal('3538.82'),
                status='active', contact_unlocks_remaining=42, payment_ref='TXN-GOLD-ARJUN01',
                starts_at=now - timedelta(days=10), ends_at=now + timedelta(days=170),
            )
        else:
            sub_arjun = Subscription.objects.filter(user=arjun).first()
        Payment.objects.get_or_create(
            order_id='ORD-SEED-ARJUN01',
            defaults={
                'user': arjun, 'plan': plans['gold'], 'subscription': sub_arjun,
                'transaction_id': 'TXN-GOLD-ARJUN01', 'invoice_number': 'INV-2026-00001',
                'base_amount': Decimal('2999.00'), 'discount_amount': Decimal('0.00'),
                'tax_amount': Decimal('539.82'), 'total_amount': Decimal('3538.82'),
                'payment_method': 'upi', 'payment_account_masked': 'UPI: arjun@okaxis',
                'status': 'success', 'paid_at': now - timedelta(days=10),
            },
        )

        if not Subscription.objects.filter(user=kabir).exists():
            sub_kabir = Subscription.objects.create(
                user=kabir, plan=plans['platinum'], amount_paid=Decimal('5898.82'),
                status='active', contact_unlocks_remaining=118, payment_ref='TXN-PLAT-KABIR01',
                starts_at=now - timedelta(days=5), ends_at=now + timedelta(days=360),
            )
        else:
            sub_kabir = Subscription.objects.filter(user=kabir).first()
        Payment.objects.get_or_create(
            order_id='ORD-SEED-KABIR01',
            defaults={
                'user': kabir, 'plan': plans['platinum'], 'subscription': sub_kabir,
                'transaction_id': 'TXN-PLAT-KABIR01', 'invoice_number': 'INV-2026-00002',
                'base_amount': Decimal('4999.00'), 'discount_amount': Decimal('0.00'),
                'tax_amount': Decimal('899.82'), 'total_amount': Decimal('5898.82'),
                'payment_method': 'card', 'payment_account_masked': 'Visa •••• 4242',
                'status': 'success', 'paid_at': now - timedelta(days=5),
            },
        )

        # Sample open reports for admin moderation queue
        if not Report.objects.exists():
            Report.objects.create(
                reporter=meera, reported_user=users['vikram'],
                reason='fake_profile',
                description='Company details on this profile looked inconsistent during our initial screening.',
                status='open',
            )
            Report.objects.create(
                reporter=users['harpreet'], reported_user=users['dev'],
                reason='spam',
                description='Received repeated unsolicited messages asking for off-platform contact quickly.',
                status='open',
            )

        self.stdout.write(self.style.SUCCESS('Destinova demo data seeded successfully!'))
        self.stdout.write('  Admin login:  admin@destinova.demo / Admin@1234')
        self.stdout.write('  Member login: ananya@destinova.demo / Demo@1234')
        self.stdout.write('  Member login: arjun@destinova.demo / Demo@1234')
