def _split_csv(value):
    if not value:
        return []
    return [item.strip().lower() for item in value.split(',') if item.strip()]


def compute_match_score(viewer_user, target_profile):
    """Calculate compatibility score (0-100) and breakdown against viewer's PartnerPreference."""
    pref = getattr(viewer_user, 'partner_preference', None)
    if not pref:
        return {'score': 72, 'breakdown': [], 'matched_count': 0, 'total_criteria': 0}

    breakdown = []
    earned = 0
    possible = 0

    def add_check(label, weight, passed, detail):
        nonlocal earned, possible
        possible += weight
        if passed:
            earned += weight
        breakdown.append({'label': label, 'matched': passed, 'detail': detail, 'weight': weight})

    # Age
    if target_profile.age is not None:
        ok = pref.min_age <= target_profile.age <= pref.max_age
        add_check('Age', 20, ok, f'{target_profile.age} yrs (pref: {pref.min_age}-{pref.max_age})')

    # Height
    if target_profile.height_cm:
        ok = pref.min_height_cm <= target_profile.height_cm <= pref.max_height_cm
        add_check('Height', 10, ok, f'{target_profile.height_cm} cm')

    # Marital status
    statuses = _split_csv(pref.marital_statuses)
    if statuses:
        ok = target_profile.marital_status.lower() in statuses
        add_check('Marital Status', 15, ok, target_profile.marital_status.replace('_', ' ').title())

    # Religion
    religions = _split_csv(pref.religions)
    if religions and target_profile.religion:
        ok = target_profile.religion.lower() in religions
        add_check('Religion', 15, ok, target_profile.religion)

    # Mother tongue
    tongues = _split_csv(pref.mother_tongues)
    if tongues and target_profile.mother_tongue:
        ok = target_profile.mother_tongue.lower() in tongues
        add_check('Mother Tongue', 10, ok, target_profile.mother_tongue)

    # Location
    cities = _split_csv(pref.preferred_cities)
    countries = _split_csv(pref.preferred_countries)
    if cities:
        ok = target_profile.city.lower() in cities
        add_check('City', 15, ok, target_profile.city or 'Not specified')
    elif countries and target_profile.country:
        ok = target_profile.country.lower() in countries
        add_check('Country', 10, ok, target_profile.country)

    # Diet
    diets = _split_csv(pref.diet_preferences)
    if diets and target_profile.diet:
        ok = target_profile.diet.lower() in diets
        add_check('Diet', 5, ok, target_profile.diet.replace('_', ' ').title())

    # Income
    if pref.min_income_lpa is not None and target_profile.annual_income_lpa is not None:
        ok = target_profile.annual_income_lpa >= pref.min_income_lpa
        add_check('Annual Income', 10, ok, f'₹{target_profile.annual_income_lpa} LPA')

    # Education
    edu_terms = _split_csv(pref.preferred_education)
    if edu_terms and target_profile.education:
        lower_edu = target_profile.education.lower()
        ok = any(term in lower_edu for term in edu_terms)
        add_check('Education', 10, ok, target_profile.education)

    if possible == 0:
        return {'score': 75, 'breakdown': breakdown, 'matched_count': 0, 'total_criteria': 0}

    score = round((earned / possible) * 100)
    matched_count = sum(1 for item in breakdown if item['matched'])
    return {
        'score': score,
        'breakdown': breakdown,
        'matched_count': matched_count,
        'total_criteria': len(breakdown),
    }
