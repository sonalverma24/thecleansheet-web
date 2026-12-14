import Link from "next/link";
import PolicyPage, { PolicySection, POLICY_EMAIL, POLICY_PHONE } from "@/components/PolicyPage";

export const metadata = {
  alternates: { canonical: "https://thecleansheet.in/refund-policy" },
  title: "Refund and Cancellation Policy",
  description: "When The Clean Sheet™ refunds a payment, what cannot be refunded, and how to cancel or ask for a refund.",
};

export default function RefundPolicyPage() {
  return (
    <PolicyPage title="Refund and Cancellation Policy" updated="December 2026" current="/refund-policy">
      <section>
        <p>
          This policy covers everything you pay The Clean Sheet™ for through{" "}
          <a href="https://thecleansheet.in" className="text-teal-600 hover:underline">thecleansheet.in</a>: digital
          downloads, live sessions and courses, and certification and other services for brands. In short: if you have
          not used a service, you can ask for a refund. Downloads are not refundable.
        </p>
      </section>

      <PolicySection title="1. Services you have not used">
        <p>You can cancel and ask for a full refund if the service has not been used. A service counts as used once:</p>
        <ul className="list-disc pl-5 mt-3 space-y-1.5">
          <li><strong>Live sessions and courses:</strong> the session has started, or you have opened its recording or materials.</li>
          <li><strong>Certification and services for brands:</strong> we have started work on your product, such as checking its documents, formula or claims.</li>
        </ul>
        <p className="mt-3">
          If we cancel a service before it is delivered, you get a full refund.
        </p>
      </PolicySection>

      <PolicySection title="2. What is not refundable">
        <ul className="list-disc pl-5 space-y-1.5">
          <li><strong>Digital downloads,</strong> such as guides, reports and templates, once the purchase is complete.</li>
          <li><strong>Services already used,</strong> as described above.</li>
          <li><strong>Certification outcomes.</strong> The fee pays for the evaluation, so it is not refunded if a product does not meet the standard.</li>
        </ul>
      </PolicySection>

      <PolicySection title="3. Payment and file problems">
        <ul className="list-disc pl-5 space-y-1.5">
          <li>If you were charged twice for one order, we refund the extra payment.</li>
          <li>If money left your account but the order failed, tell us and we will trace it with the payment provider.</li>
          <li>If a download does not arrive or does not open, we send it again. If we cannot give you a working file, we refund you.</li>
        </ul>
        <p className="mt-3">Nothing in this policy limits your rights under the Consumer Protection Act, 2019.</p>
      </PolicySection>

      <PolicySection title="4. How to cancel or ask for a refund">
        <p>
          Email <a href={`mailto:${POLICY_EMAIL}`} className="text-teal-600 hover:underline">{POLICY_EMAIL}</a> or call{" "}
          <a href={`tel:${POLICY_PHONE.replace(/-/g, "")}`} className="text-teal-600 hover:underline">{POLICY_PHONE}</a> with
          your name, the email you used to pay, what you bought and the payment ID from your receipt.
        </p>
      </PolicySection>

      <PolicySection title="5. When you get the money">
        <p>
          We confirm by email whether a refund is approved. Approved refunds go back to the payment method you used. They
          usually arrive within 5 to 7 working days of approval, depending on your bank.
        </p>
      </PolicySection>

      <section>
        <p>
          For how and when orders arrive, see the{" "}
          <Link href="/delivery-policy" className="text-teal-600 hover:underline">Delivery Policy</Link>.
        </p>
      </section>
    </PolicyPage>
  );
}
