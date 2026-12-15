import Link from "next/link";
import PolicyPage, { PolicySection, POLICY_EMAIL } from "@/components/PolicyPage";

export const metadata = {
  alternates: { canonical: "https://thecleansheet.in/delivery-policy" },
  title: "Shipping and Delivery Policy",
  description: "How The Clean Sheet™ delivers digital products, live sessions and certificates, and what to do if something does not arrive.",
};

export default function DeliveryPolicyPage() {
  return (
    <PolicyPage title="Shipping and Delivery Policy" updated="December 2026" current="/delivery-policy">
      <PolicySection title="1. Digital products">
        <p>
          Guides, reports and other digital products are delivered digitally, by email or as a download, usually within 24
          hours of payment. Nothing is shipped and there is no delivery charge.
        </p>
      </PolicySection>

      <PolicySection title="2. Live sessions and courses">
        <p>
          These take place online. We email the joining details to the address you used to pay, before the session starts.
        </p>
      </PolicySection>

      <PolicySection title="3. Certification">
        <p>Certification results are delivered in two ways:</p>
        <ul className="list-disc pl-5 mt-3 space-y-1.5">
          <li><strong>Digital:</strong> the certificate is emailed to you once certification is granted.</li>
          <li><strong>Physical:</strong> a printed certificate is sent by courier to the address you give us. We share the dispatch details by email.</li>
        </ul>
        <p className="mt-3">
          How long the evaluation takes depends on the product and on how soon we receive the documents we ask for. We
          confirm the expected timeline, and any courier charge, in writing before work starts. Paying for an evaluation
          does not guarantee that a certificate is issued.
        </p>
      </PolicySection>

      <PolicySection title="4. If something does not arrive">
        <p>
          Check your spam folder first, then email{" "}
          <a href={`mailto:${POLICY_EMAIL}`} className="text-teal-600 hover:underline">{POLICY_EMAIL}</a> with your payment
          ID. We will send a digital item again. If a printed certificate is lost or damaged on the way to you, we will
          replace it at no charge.
        </p>
      </PolicySection>

      <section>
        <p>
          For cancellations, see the{" "}
          <Link href="/refund-policy" className="text-teal-600 hover:underline">Refund and Cancellation Policy</Link>.
        </p>
      </section>
    </PolicyPage>
  );
}
