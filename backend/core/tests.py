import io
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from django.test import TestCase
from PIL import Image
from rest_framework.test import APIClient

from accounts.models import User
from matchmaking.models import Interest, Report
from profiles.models import Profile, ProfilePhoto


def _make_png_bytes():
    buf = io.BytesIO()
    img = Image.new('RGB', (120, 120), color=(124, 45, 65))
    img.save(buf, format='PNG')
    buf.seek(0)
    return buf.read()


class DestinovaAPITestSuite(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command('seed_data', verbosity=0)

    def _login(self, email, password):
        client = APIClient()
        res = client.post('/api/auth/login/', {'identifier': email, 'password': password}, format='json')
        self.assertEqual(res.status_code, 200)
        client.credentials(HTTP_AUTHORIZATION=f"Token {res.data['token']}")
        return client, res.data['user']

    def test_public_landing_and_plans(self):
        client = APIClient()
        res = client.get('/api/public/landing/')
        self.assertEqual(res.status_code, 200)
        self.assertGreaterEqual(res.data['stats']['active_profiles'], 8)
        self.assertEqual(len(res.data['plans']), 3)
        self.assertEqual(len(res.data['stories']), 3)

    def test_register_profile_privacy_and_admin_approval(self):
        client = APIClient()

        # Invalid phone numbers must be rejected
        for bad_phone in ('', '12345', '98765432101', '98765abcde', '+919876543210'):
            bad = client.post('/api/auth/register/', {
                'email': 'newmember@destinova.demo',
                'password': 'StrongPassword123',
                'full_name': 'Kavya Iyer',
                'gender': 'female',
                'phone': bad_phone,
            }, format='json')
            self.assertEqual(bad.status_code, 400, f'Expected 400 for phone={bad_phone!r}')

        reg = client.post('/api/auth/register/', {
            'email': 'newmember@destinova.demo',
            'password': 'StrongPassword@123',
            'full_name': 'Kavya Iyer',
            'gender': 'female',
            'date_of_birth': '1997-08-12',
            'phone': '9876543210',
            'city': 'Chennai',
            'religion': 'Hindu',
        }, format='json')
        self.assertEqual(reg.status_code, 201)
        token = reg.data['token']
        new_user_id = reg.data['user']['id']
        client.credentials(HTTP_AUTHORIZATION=f'Token {token}')

        # Non-admin must NOT access admin endpoints
        forbidden = client.get('/api/admin/overview/')
        self.assertEqual(forbidden.status_code, 403)

        # Pending profile should not appear in another member's discover list
        arjun_client, _ = self._login('arjun@destinova.demo', 'Demo@1234')
        disc = arjun_client.get('/api/match/discover/?q=Kavya')
        self.assertEqual(disc.status_code, 200)
        self.assertEqual(disc.data['count'], 0)

        # Admin approves profile
        admin_client, _ = self._login('admin@destinova.demo', 'Admin@1234')
        appr = admin_client.post(f'/api/admin/users/{new_user_id}/action/', {'action': 'approve_profile'}, format='json')
        self.assertEqual(appr.status_code, 200)

        # Now visible in discover
        disc_after = arjun_client.get('/api/match/discover/?q=Kavya')
        self.assertEqual(disc_after.data['count'], 1)
        # Verify profile lookup by DST code works too
        code = disc_after.data['results'][0]['profile_code']
        detail = arjun_client.get(f'/api/profiles/{code}/')
        self.assertEqual(detail.status_code, 200)
        self.assertFalse(detail.data['contact_info']['visible'])

    def test_interest_mutual_chat_authorization(self):
        rohan_client, rohan_user = self._login('rohan@destinova.demo', 'Demo@1234')
        ananya_client, ananya_user = self._login('ananya@destinova.demo', 'Demo@1234')

        # Before acceptance, Rohan cannot message Ananya
        blocked_msg = rohan_client.post(
            f"/api/match/conversations/{ananya_user['id']}/messages/",
            {'body': 'Hello before accept'},
            format='json',
        )
        self.assertEqual(blocked_msg.status_code, 403)

        # Ananya accepts Rohan's seeded pending interest
        interest = Interest.objects.get(sender_id=rohan_user['id'], receiver_id=ananya_user['id'])
        acc = ananya_client.post(f'/api/match/interests/{interest.id}/respond/', {'action': 'accept'}, format='json')
        self.assertEqual(acc.status_code, 200)
        self.assertEqual(acc.data['status'], 'accepted')

        # Now messaging works both ways
        sent = rohan_client.post(
            f"/api/match/conversations/{ananya_user['id']}/messages/",
            {'body': 'Nice to connect with you, Ananya!'},
            format='json',
        )
        self.assertEqual(sent.status_code, 201)

    def test_photo_upload_and_admin_moderation(self):
        ananya_client, _ = self._login('ananya@destinova.demo', 'Demo@1234')
        upload = SimpleUploadedFile('portrait.png', _make_png_bytes(), content_type='image/png')
        res = ananya_client.post('/api/profiles/photos/', {'image': upload}, format='multipart')
        self.assertEqual(res.status_code, 201)
        photo_id = res.data['id']
        self.assertEqual(res.data['moderation_status'], 'pending')

        admin_client, _ = self._login('admin@destinova.demo', 'Admin@1234')
        mod = admin_client.post(f'/api/admin/photos/{photo_id}/moderate/', {'action': 'approve'}, format='json')
        self.assertEqual(mod.status_code, 200)
        self.assertEqual(mod.data['moderation_status'], 'approved')
        # Clean up uploaded test file
        photo = ProfilePhoto.objects.get(id=photo_id)
        photo.image.delete(save=False)

    def test_report_resolve_and_suspend(self):
        admin_client, _ = self._login('admin@destinova.demo', 'Admin@1234')
        reports = admin_client.get('/api/admin/reports/?status=open')
        self.assertEqual(reports.status_code, 200)
        self.assertGreaterEqual(len(reports.data), 1)
        rep = reports.data[0]
        res = admin_client.post(
            f"/api/admin/reports/{rep['id']}/resolve/",
            {'action': 'resolve', 'admin_note': 'Verified report', 'suspend_user': True},
            format='json',
        )
        self.assertEqual(res.status_code, 200)
        target = User.objects.get(id=rep['reported_user_id'])
        self.assertTrue(target.is_suspended)

        # Suspended user cannot log in
        login_attempt = APIClient().post(
            '/api/auth/login/',
            {'identifier': target.email, 'password': 'Demo@1234'},
            format='json',
        )
        self.assertEqual(login_attempt.status_code, 400)

    def test_membership_subscribe_and_admin_cms(self):
        ananya_client, _ = self._login('ananya@destinova.demo', 'Demo@1234')
        plans = ananya_client.get('/api/public/plans/').data
        sub = ananya_client.post('/api/public/subscribe/', {'plan_id': plans[0]['id']}, format='json')
        self.assertEqual(sub.status_code, 201)
        self.assertEqual(sub.data['status'], 'active')

        admin_client, _ = self._login('admin@destinova.demo', 'Admin@1234')
        overview = admin_client.get('/api/admin/overview/')
        self.assertEqual(overview.status_code, 200)
        self.assertGreater(overview.data['kpis']['total_revenue'], 0)

        story = admin_client.post('/api/admin/stories/', {
            'couple_name': 'Neha & Karan',
            'city': 'Pune',
            'quote': 'A calm and thoughtful beginning.',
            'story': 'We met through Destinova and felt an immediate bond.',
            'is_published': True,
        }, format='json')
        self.assertEqual(story.status_code, 201)

    def test_payment_checkout_coupon_failure_receipt_and_admin_refund(self):
        ananya_client, _ = self._login('ananya@destinova.demo', 'Demo@1234')
        plans = ananya_client.get('/api/public/plans/').data
        gold = next(p for p in plans if p['slug'] == 'gold')

        # Validate coupon WELCOME10
        val = ananya_client.post('/api/public/coupons/validate/', {
            'plan_id': gold['id'],
            'coupon_code': 'WELCOME10',
        }, format='json')
        self.assertEqual(val.status_code, 200)
        self.assertEqual(val.data['discount_percent'], 10)
        self.assertGreater(float(val.data['tax_amount']), 0)

        # Simulate declined payment
        declined_order = ananya_client.post('/api/public/payments/initiate/', {
            'plan_id': gold['id'],
            'coupon_code': 'WELCOME10',
        }, format='json')
        self.assertEqual(declined_order.status_code, 201)
        fail_res = ananya_client.post('/api/public/payments/confirm/', {
            'order_id': declined_order.data['order_id'],
            'payment_method': 'upi',
            'upi_id': 'ananya@okaxis',
            'simulate_failure': True,
        }, format='json')
        self.assertEqual(fail_res.status_code, 402)
        self.assertEqual(fail_res.data['payment']['status'], 'failed')

        # Successful card payment
        order = ananya_client.post('/api/public/payments/initiate/', {
            'plan_id': gold['id'],
            'coupon_code': 'WELCOME10',
        }, format='json')
        self.assertEqual(order.status_code, 201)
        pay_res = ananya_client.post('/api/public/payments/confirm/', {
            'order_id': order.data['order_id'],
            'payment_method': 'card',
            'card_last4': '4242',
            'card_brand': 'Visa',
        }, format='json')
        self.assertEqual(pay_res.status_code, 200)
        self.assertEqual(pay_res.data['payment']['status'], 'success')
        self.assertTrue(pay_res.data['payment']['invoice_number'].startswith('INV-'))

        # Non-owner cannot view receipt
        rohan_client, _ = self._login('rohan@destinova.demo', 'Demo@1234')
        denied = rohan_client.get(f"/api/public/payments/{order.data['order_id']}/receipt/")
        self.assertEqual(denied.status_code, 403)

        # Admin lists payments & refunds Ananya's payment
        admin_client, _ = self._login('admin@destinova.demo', 'Admin@1234')
        ledger = admin_client.get('/api/admin/payments/')
        self.assertEqual(ledger.status_code, 200)
        self.assertGreater(ledger.data['summary']['collected_total'], 0)

        refund = admin_client.post(f"/api/admin/payments/{pay_res.data['payment']['id']}/refund/", {}, format='json')
        self.assertEqual(refund.status_code, 200)
        self.assertEqual(refund.data['status'], 'refunded')

    def test_scan_and_pay_qr_submission_and_admin_verification(self):
        ananya_client, _ = self._login('ananya@destinova.demo', 'Demo@1234')
        plans = ananya_client.get('/api/public/plans/').data
        silver = next(p for p in plans if p['slug'] == 'silver')

        order = ananya_client.post('/api/public/payments/initiate/', {'plan_id': silver['id']}, format='json')
        self.assertEqual(order.status_code, 201)
        self.assertEqual(order.data['total_amount'], '1.00')
        self.assertEqual(order.data['payee_upi'], '8766668704@fam')
        self.assertIn('pa=8766668704@fam', order.data['upi_deep_link'])
        self.assertIn('am=1.00', order.data['upi_deep_link'])

        # Submit QR payment with UTR — must NOT auto-activate subscription
        submit = ananya_client.post('/api/public/payments/confirm/', {
            'order_id': order.data['order_id'],
            'payment_method': 'qr',
            'utr_number': '412345678901',
        }, format='json')
        self.assertEqual(submit.status_code, 200)
        self.assertEqual(submit.data['payment']['status'], 'awaiting_verification')
        self.assertIsNone(submit.data['subscription'])
        self.assertIn('8766668704@fam', submit.data['payment']['payment_account_masked'])

        # Non-admin cannot verify payments
        denied = ananya_client.post(f"/api/admin/payments/{submit.data['payment']['id']}/verify/", {'action': 'approve'}, format='json')
        self.assertEqual(denied.status_code, 403)

        # Admin verifies & activates subscription
        admin_client, _ = self._login('admin@destinova.demo', 'Admin@1234')
        verified = admin_client.post(
            f"/api/admin/payments/{submit.data['payment']['id']}/verify/",
            {'action': 'approve'},
            format='json',
        )
        self.assertEqual(verified.status_code, 200)
        self.assertEqual(verified.data['status'], 'success')
        self.assertTrue(verified.data['invoice_number'].startswith('INV-'))

    def test_three_free_messages_then_premium_required(self):
        rohan_client, rohan_user = self._login('rohan@destinova.demo', 'Demo@1234')
        ananya_client, ananya_user = self._login('ananya@destinova.demo', 'Demo@1234')

        # Accept pending interest so chat unlocks
        interest = Interest.objects.get(sender_id=rohan_user['id'], receiver_id=ananya_user['id'])
        ananya_client.post(f'/api/match/interests/{interest.id}/respond/', {'action': 'accept'}, format='json')

        # First 3 messages succeed for free member (Rohan)
        for idx in (1, 2, 3):
            res = rohan_client.post(
                f"/api/match/conversations/{ananya_user['id']}/messages/",
                {'body': f'Free message #{idx}'},
                format='json',
            )
            self.assertEqual(res.status_code, 201)
            self.assertEqual(res.data['quota']['remaining_free'], 3 - idx)

        # 4th message is BLOCKED with 402 Payment Required
        blocked = rohan_client.post(
            f"/api/match/conversations/{ananya_user['id']}/messages/",
            {'body': 'Fourth message without plan'},
            format='json',
        )
        self.assertEqual(blocked.status_code, 402)
        self.assertTrue(blocked.data['quota']['locked'])

        # Activate Silver ₹1 plan -> Admin verifies -> 4th message succeeds!
        silver = next(p for p in rohan_client.get('/api/public/plans/').data if p['slug'] == 'silver')
        order = rohan_client.post('/api/public/payments/initiate/', {'plan_id': silver['id']}, format='json')
        submit = rohan_client.post('/api/public/payments/confirm/', {
            'order_id': order.data['order_id'],
            'payment_method': 'qr',
            'utr_number': '998877665544',
        }, format='json')
        admin_client, _ = self._login('admin@destinova.demo', 'Admin@1234')
        admin_client.post(f"/api/admin/payments/{submit.data['payment']['id']}/verify/", {'action': 'approve'}, format='json')

        unlocked = rohan_client.post(
            f"/api/match/conversations/{ananya_user['id']}/messages/",
            {'body': 'Fourth message after upgrading!'},
            format='json',
        )
        self.assertEqual(unlocked.status_code, 201)
        self.assertTrue(unlocked.data['quota']['is_premium'])

    def test_adult_18_plus_dob_required_for_register_edit_and_login(self):
        from datetime import date
        client = APIClient()

        # Future DOB (like 2031-10-15) and underage DOB must be rejected
        for bad_dob in ('2031-10-15', '2015-05-01', None):
            payload = {
                'email': 'young@destinova.demo',
                'password': 'StrongPassword123',
                'full_name': 'Young User',
                'gender': 'male',
                'phone': '9123456780',
            }
            if bad_dob is not None:
                payload['date_of_birth'] = bad_dob
            res = client.post('/api/auth/register/', payload, format='json')
            self.assertEqual(res.status_code, 400, f'Expected 400 for dob={bad_dob!r}')

        # Existing member cannot change DOB to under 18 / future
        rohan_client, rohan_user = self._login('rohan@destinova.demo', 'Demo@1234')
        bad_patch = rohan_client.patch('/api/profiles/me/', {'date_of_birth': '2031-10-15'}, format='json')
        self.assertEqual(bad_patch.status_code, 400)

        # Underage existing profile must be blocked at login
        rohan_prof = Profile.objects.get(user_id=rohan_user['id'])
        orig_dob = rohan_prof.date_of_birth
        rohan_prof.date_of_birth = date(date.today().year - 16, 1, 1)
        rohan_prof.save(update_fields=['date_of_birth'])
        denied_login = APIClient().post(
            '/api/auth/login/',
            {'identifier': 'rohan@destinova.demo', 'password': 'Demo@1234'},
            format='json',
        )
        self.assertEqual(denied_login.status_code, 400)
        rohan_prof.date_of_birth = orig_dob
        rohan_prof.save(update_fields=['date_of_birth'])

    def test_strong_password_rules_on_register_and_change_password(self):
        client = APIClient()
        weak_passwords = ['12345', 'abcdefgh', 'Abcdefgh', 'Abcdef12', 'abcdef12!', 'ABCDEF12!', 'Abcd 123!']
        for weak in weak_passwords:
            res = client.post('/api/auth/register/', {
                'email': 'pwtest@destinova.demo',
                'password': weak,
                'full_name': 'PW Tester',
                'gender': 'male',
                'date_of_birth': '1997-04-10',
                'phone': '9123456789',
            }, format='json')
            self.assertEqual(res.status_code, 400, f'Expected 400 for weak password={weak!r}')

        ok_reg = client.post('/api/auth/register/', {
            'email': 'pwtest@destinova.demo',
            'password': 'ValidPass@123',
            'full_name': 'PW Tester',
            'gender': 'male',
            'date_of_birth': '1997-04-10',
            'phone': '9123456789',
        }, format='json')
        self.assertEqual(ok_reg.status_code, 201)
        client.credentials(HTTP_AUTHORIZATION=f"Token {ok_reg.data['token']}")

        # Change password rejects weak and accepts strong
        bad_chg = client.post('/api/auth/change-password/', {
            'current_password': 'ValidPass@123',
            'new_password': 'weakpassword',
        }, format='json')
        self.assertEqual(bad_chg.status_code, 400)

        good_chg = client.post('/api/auth/change-password/', {
            'current_password': 'ValidPass@123',
            'new_password': 'NewStrong@456',
        }, format='json')
        self.assertEqual(good_chg.status_code, 200)


