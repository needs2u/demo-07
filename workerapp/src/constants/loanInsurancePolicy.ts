// Partner Loan & Insurance Facilitation — Privacy Policy & Terms and
// Conditions. English only (not run through the app's translations.ts
// system, unlike the general Settings privacy blurb) — this is a legal
// document supplied verbatim by Needs2U, not app copy, and accurate legal
// translation into every supported language is out of scope here.
//
// Two placeholders from the source text were filled in rather than left as
// literal brackets: the "facilitation fee" clause defaults to "does not
// currently charge" (no Lending Partner is tied up yet, so there is nothing
// to charge a fee on), and the grievance contact reuses the same
// support@needs2u.com address already used elsewhere in this app (see
// JobScreens.tsx's issue-report mailto link) rather than inventing a new one.

export const LOAN_INSURANCE_POLICY_TITLE = 'Needs2U Partner Loan & Insurance Facilitation — Privacy Policy & Terms and Conditions';
export const LOAN_INSURANCE_POLICY_EFFECTIVE_DATE = 'Effective from the date this policy is published in the Partner App. Applies to every loan or insurance form submitted on or after that date.';

export interface PolicySection {
  heading: string;
  body: string;
}

export const LOAN_INSURANCE_POLICY_SECTIONS: PolicySection[] = [
  {
    heading: '1. Introduction & Scope',
    body: `This document sets out the Privacy Policy and Terms and Conditions that apply specifically to two optional facilitation services offered by Needs2U to Partners on the Needs2U Partner App: (a) the Loan Facilitation Service, and (b) the Insurance Facilitation Service. It supplements, and does not replace, the main Needs2U Partner Agreement and the general Needs2U Privacy Policy, both of which continue to apply to a Partner's overall use of the platform.

This policy applies only to Partners who choose to fill in the Loan Application Form and/or the Insurance Application Form made available inside the Partner App. A Partner who does not fill either form is not bound by the loan- or insurance-specific clauses below, though the rest of the Partner Agreement continues to apply.

${LOAN_INSURANCE_POLICY_EFFECTIVE_DATE}`
  },
  {
    heading: '2. Eligibility & Applicability',
    body: `1. Partners with less than 6 months of active tenure on Needs2U ("New Partners"): filling the Loan Application Form and/or Insurance Application Form is entirely optional. A New Partner may choose to submit either form voluntarily, and doing so is treated as express consent to this Policy for that specific form.

2. Partners with 6 months or more of active tenure on Needs2U ("Eligible Partners"): filling both the Loan Application Form and the Insurance Application Form is mandatory as a condition of continuing to accept bookings on the platform, unless Needs2U communicates an exemption in writing.

3. Calculation of tenure: the 6-month period is calculated from the date of the Partner's successful KYC approval and activation on the platform, based on continuous active status. Periods of suspension, deactivation, or account freeze do not count toward the 6-month tenure.

4. Before the 6-month mark: if a Partner attempts to submit a form before becoming an Eligible Partner, the App will accept it as an optional, voluntary submission; it does not entitle the Partner to any different treatment or priority once mandatory status begins.

5. Needs2U may, at its discretion, change the 6-month threshold, extend it, or reduce it for specific Partner categories, with prior notice through the Partner App.`
  },
  {
    heading: '2.1 Loan Facilitation — Privacy Policy',
    body: `a. Data collected on the Loan Application Form
• Personal details: full name, date of birth, gender, address, phone number, email.
• Identity & KYC documents: Aadhaar, PAN, and any other ID already held on file from Partner onboarding.
• Financial details: monthly/average income, existing loans or EMIs, bank account details, desired loan amount, loan type (e.g. personal, vehicle, business), and tenure preference.
• Platform activity data: booking history, earnings history, and active-tenure duration on Needs2U, used to support the lead sent to lenders.

b. Purpose of collection
This data is collected solely to generate a loan lead and share it with third-party banks, NBFCs, or other lending institutions ("Lending Partners") that Needs2U has tied up with, so that the Lending Partner can assess and process the Partner's loan request.

c. Sharing with Lending Partners
By submitting the form, the Partner expressly consents to Needs2U sharing the above data with one or more Lending Partners as a lead. Once shared, the Lending Partner's own privacy policy and data practices govern how they use, store, and process that data — Needs2U does not control this and is not responsible for it. Needs2U may share the same lead with more than one Lending Partner to help the Partner get the best possible offer, unless the Partner opts for a single-lender preference where such an option is offered in-app.

d. Data retention
Needs2U retains loan application data for as long as the Partner's account is active, plus a reasonable period after (currently up to 3 years) for grievance-handling, audit, and regulatory purposes, after which it is deleted or anonymized, except where a longer retention is required by law.

e. Partner rights
A Partner may, at any time, request access to, correction of, or deletion of their loan application data (subject to what has already been shared with a Lending Partner, which Needs2U cannot retroactively recall) by writing to the grievance contact in Section 8. A Partner may also withdraw consent for future sharing, which stops new leads from being generated but does not affect leads already shared.`
  },
  {
    heading: '2.2 Insurance Facilitation — Privacy Policy',
    body: `a. Data collected on the Insurance Application Form
• Personal details: full name, date of birth, gender, address, phone number, email, nominee details.
• Identity & KYC documents: Aadhaar, PAN, and other ID already held from onboarding.
• Health/vehicle/asset declarations relevant to the type of insurance applied for (e.g. basic health declarations for a personal accident/health cover, vehicle details for a vehicle cover), as required by the specific insurer's proposal form once a tie-up exists.
• Platform activity data: booking volume and earnings history, used to determine insurance eligibility and premium.
• Transaction data: the per-booking insurance deduction amount and history, once the feature is active.

b. Purpose of collection
This data is collected to generate an insurance lead and, once Needs2U has an active partnership with an insurance company ("Insurance Partner"), to share it with that Insurance Partner so they can issue and administer a policy for the Partner, and to support any claim the Partner may raise.

c. Current status — no Insurance Partner onboarded yet
As of the effective date of this Policy, Needs2U has not yet tied up with any insurance company. The Insurance Application Form is being introduced in advance so that interested Partners can register their intent. No per-booking insurance deduction will begin, and no data will be shared with any insurer, until an Insurance Partner is onboarded. Needs2U will notify Partners in-app and update this Policy with the Insurance Partner's identity and specific terms before any deduction or data sharing begins, and will seek fresh confirmation of consent at that time.

d. Sharing with the Insurance Partner (once onboarded)
By submitting the form, the Partner consents to their data being shared with the Insurance Partner as a lead, and to relevant transaction data (per-booking deduction records) being shared with the Insurance Partner for premium administration and claims processing. The Insurance Partner's own privacy policy governs their use of this data thereafter; Needs2U does not control this.

e. Data retention
Insurance application data is retained for as long as the Partner's account is active plus a reasonable period after (currently up to 3 years) for audit, grievance, and regulatory purposes, unless a longer period is required by law or by the insurance policy's own claims-window requirements.

f. Partner rights
A Partner may request access, correction, deletion, or withdrawal of consent for the insurance form at any time via the grievance contact in Section 8, subject to data already shared with an onboarded Insurance Partner, which Needs2U cannot retroactively recall.`
  },
  {
    heading: '3.1 Loan Facilitation — Terms and Conditions',
    body: `1. Role of Needs2U: Needs2U is a technology facilitator and lead-generation bridge only. Needs2U is not a bank, non-banking financial company (NBFC), lender, loan broker, or financial advisor, and does not itself lend money to Partners.

2. No guarantee of outcome: submitting the Loan Application Form does not guarantee loan approval, any particular interest rate, tenure, loan amount, or disbursal timeline. All such decisions rest entirely with the Lending Partner, based on their own credit policy and underwriting.

3. The loan agreement is between the Partner and the lender: any loan sanctioned is governed solely by the agreement executed between the Partner and the Lending Partner. Needs2U is not a party to that agreement and has no rights or obligations under it.

4. No liability for the lender's conduct: Needs2U shall not be held responsible or liable for any issue arising from the Lending Partner's side, including but not limited to: rejection or delay of the loan application, the interest rate, processing fees or other charges levied, mis-selling, misrepresentation, fraud, errors, deficiency of service, or any dispute between the Partner and the Lending Partner regarding disbursal, repayment, foreclosure, or recovery.

5. Partner's responsibility: the Partner is solely responsible for (a) the accuracy of the information provided in the form, (b) independently reviewing and understanding all terms, interest rates, and charges quoted by the Lending Partner before accepting any loan offer, and (c) all repayment obligations once a loan is disbursed.

6. Facilitation fee: Needs2U does not currently charge a facilitation fee for the loan lead service. Should Needs2U introduce such a fee in the future, it will be disclosed to the Partner in advance before it applies.

7. No advice: nothing on the Loan Application Form or communicated by Needs2U constitutes financial or legal advice. Partners are encouraged to seek independent advice before taking any loan.`
  },
  {
    heading: '3.2 Insurance Facilitation — Terms and Conditions',
    body: `1. Role of Needs2U: Needs2U acts strictly as a facilitator and bridge connecting Partners to a third-party insurance company. Needs2U is not an insurer, and unless separately and specifically licensed as an insurance intermediary (corporate agent/broker) under applicable IRDAI regulations, Needs2U does not underwrite, sell, or administer insurance policies itself.

2. Feature currently in planning: as of the effective date of this Policy, no insurance company has been onboarded as an Insurance Partner. This Section 3.2 describes how the feature will operate once an Insurance Partner is finalized, and takes effect for a given Partner only once Needs2U activates the feature and that Partner has given fresh confirmation as described in Section 2.2(c).

3. Per-booking deduction: once the feature is live, an amount (currently anticipated to be approximately ₹1–₹2 per booking, subject to change) will be deducted from the Partner's earnings per completed booking to fund insurance premium/charges. The exact amount, structure, and frequency of this deduction will be fixed based on the terms agreed with the Insurance Partner and will be clearly communicated in-app before it starts, and whenever it changes.

4. Coverage governed by the insurer's policy: the scope of coverage, sum insured, inclusions, exclusions, waiting periods, and claims process are determined entirely by the Insurance Partner's policy wording, not by Needs2U. Partners must read and rely on the actual policy document issued by the Insurance Partner, not any summary Needs2U may provide.

5. No liability for the insurer's conduct: Needs2U shall not be responsible or liable for claim rejection, delayed settlement, changes in premium, changes in coverage, discontinuation or non-renewal of the policy, or the insolvency or exit of the Insurance Partner. Any dispute regarding a claim or policy terms must be raised directly with the Insurance Partner or through the redressal mechanism specified in that insurer's policy.

6. Change or discontinuation of the feature: Needs2U reserves the right to change the Insurance Partner, change the deduction amount, or discontinue the insurance facilitation feature altogether, with reasonable prior notice to Partners through the app. Amounts already deducted and remitted toward an active policy period are not refundable by Needs2U; any refund would be subject to the Insurance Partner's own policy terms.

7. No advice: nothing on the Insurance Application Form or communicated by Needs2U constitutes insurance or financial advice.`
  },
  {
    heading: '4. General Liability, Indemnity & Disclaimer',
    body: `1. Bridge, not principal: For both the Loan Facilitation Service and the Insurance Facilitation Service, Needs2U's role is strictly limited to (a) collecting the Partner's information through the relevant form, and (b) passing it on as a lead to a third-party Lending Partner or Insurance Partner. Needs2U does not act as agent, guarantor, co-obligor, or fiduciary for either the Partner or the third party, and no such relationship should be inferred beyond this limited facilitation role. Needs2U is a bridge connecting Partners to these third parties — it is not responsible for, and shall bear no liability arising from, the third party's own actions, omissions, terms, pricing, or conduct once a lead has been shared.

2. No warranty of outcome: Needs2U makes no representation or warranty, express or implied, about the suitability, terms, pricing, service quality, solvency, or reliability of any Lending Partner or Insurance Partner. Needs2U's decision to work with a particular bank, NBFC, or insurer is not an endorsement of their product.

3. Exclusion of liability: to the maximum extent permitted by law, Needs2U, its officers, employees, and affiliates shall not be liable for any direct, indirect, incidental, consequential, or special loss or damage — including financial loss, loss of data, mental distress, or loss of opportunity — arising out of or in connection with: (a) any act, omission, delay, error, or deficiency of a Lending Partner or Insurance Partner; (b) any decision the Partner makes to accept or reject a loan or insurance offer; (c) any technical error in transmitting the lead; or (d) any change, suspension, or discontinuation of either facilitation service.

4. Indemnity: the Partner agrees to indemnify and hold Needs2U harmless against any claim, loss, or liability arising from false or inaccurate information the Partner provides in the Loan or Insurance Application Form.

5. Force majeure: Needs2U is not liable for any failure or delay in providing either facilitation service caused by circumstances beyond its reasonable control, including but not limited to acts of God, regulatory changes, or failure of a third-party Lending Partner's or Insurance Partner's systems.

6. No cap waiver: nothing in this Section limits any liability that cannot lawfully be excluded or limited under applicable Indian law (such as liability arising from fraud or wilful misconduct by Needs2U itself).`
  },
  {
    heading: '5. Consent, Modification, Governing Law & Grievance',
    body: `5.1 Consent: tapping "Submit" on the Loan Application Form or Insurance Application Form is treated as the Partner's explicit, informed consent to (a) the data collection and sharing described in Section 2 for that form, and (b) the terms in Section 3 and Section 4 for that service.

5.2 Withdrawal of consent: a Partner may withdraw consent for future data sharing at any time via the grievance contact below. Withdrawal stops new leads going forward but does not undo sharing that already happened, and — for an Eligible Partner (6+ months tenure) — does not remove the underlying mandatory requirement to have a form on file, so a withdrawn Partner may be asked to resubmit.

5.3 Changes to this Policy: Needs2U may update this Policy from time to time, including once an Insurance Partner is onboarded (see Section 2.2(c)). Material changes will be notified in-app, and where required by law, fresh consent will be sought before the change applies to a given Partner.

5.4 Governing law & jurisdiction: this Policy is governed by the laws of India. Any dispute relating to this Policy (as distinct from a dispute with a Lending Partner or Insurance Partner, which is handled per Section 4) is subject to the exclusive jurisdiction of the courts having jurisdiction over Needs2U's registered office in India.

5.5 Grievance officer / contact: for any question, complaint, or request relating to this Policy, a Partner may write to support@needs2u.com, and Needs2U will endeavor to respond within a reasonable time as required under applicable law.`
  },
];
