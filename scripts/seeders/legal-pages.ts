import { eq } from "drizzle-orm";
import { db } from "../../src/lib/db/client";
import { siteSettings } from "../../src/lib/db/schema";

export const DEFAULT_TERMS_HTML = `<h2>1. Acceptance of Terms</h2>
<p>By accessing or purchasing any digital product, source code, boilerplate, or engineering service from <strong>SourceMonster</strong> ("we", "us", "our"), you agree to be bound by these Terms &amp; Conditions. If you do not agree, please do not use our website or purchase our products.</p>

<h2>2. Merchant of Record &amp; Payments</h2>
<p>Our order process is conducted by our online reseller <strong>Paddle.com</strong>. Paddle.com is the Merchant of Record for all our orders. Paddle provides all customer service inquiries and handles returns and taxes for purchases made through our checkout.</p>

<h2>3. Software Licensing &amp; Usage</h2>
<p>Upon purchasing a commercial license for any SourceMonster product or boilerplate, you are granted a non-exclusive, non-transferable license to use, modify, and deploy the source code for your own personal or commercial projects according to the license tier purchased.</p>
<ul>
  <li>You may not redistribute, resell, or publish the raw source code or templates as a competing boilerplate or starter kit.</li>
  <li>You may deploy unlimited end-user applications built with the licensed codebase.</li>
  <li>All intellectual property rights not expressly granted remain with SourceMonster.</li>
</ul>

<h2>4. Updates &amp; Support</h2>
<p>Purchases include access to future updates and bug fixes for the licensed product version, as well as technical support via email at <a href="mailto:contact@sourcemonster.in">contact@sourcemonster.in</a>.</p>

<h2>5. Limitation of Liability</h2>
<p>All software and digital assets are provided "as is" without warranty of any kind. In no event shall SourceMonster be liable for any indirect, incidental, special, or consequential damages arising out of the use or inability to use our products.</p>

<h2>6. Contact Information</h2>
<p>For any questions regarding these Terms &amp; Conditions, please contact us at <a href="mailto:contact@sourcemonster.in">contact@sourcemonster.in</a>.</p>`;

export const DEFAULT_PRIVACY_HTML = `<h2>1. Information We Collect</h2>
<p>When you visit <strong>SourceMonster</strong>, submit an inquiry, or purchase a product, we may collect personal information such as your name, email address, billing details (processed securely by Paddle), and project inquiry messages.</p>

<h2>2. How We Use Your Information</h2>
<ul>
  <li>To deliver purchased digital products, source code, and license keys.</li>
  <li>To respond to customer support requests and project inquiries.</li>
  <li>To send essential product updates, security patches, and order receipts.</li>
  <li>To improve our website performance and user experience.</li>
</ul>

<h2>3. Payment Processing (Paddle)</h2>
<p>All payment transactions are processed through <strong>Paddle.com</strong>, our Merchant of Record. We do not store your credit card numbers or sensitive payment credentials on our servers. Paddle's handling of your data is governed by Paddle's Privacy Policy.</p>

<h2>4. Cookies &amp; Local Storage</h2>
<p>We use essential cookies and local storage solely for session management, theme preferences (dark/light mode), and checkout functionality.</p>

<h2>5. Your Rights &amp; Contact</h2>
<p>You may request access to, correction of, or deletion of your personal data at any time by contacting us at <a href="mailto:contact@sourcemonster.in">contact@sourcemonster.in</a>.</p>`;

export const DEFAULT_REFUND_HTML = `<h2>1. Digital Products &amp; 14-Day Refund Window</h2>
<p>At <strong>SourceMonster</strong>, we stand behind the quality of our source code, boilerplates, and commercial software products. We offer a <strong>14-day refund window</strong> from the date of purchase if:</p>
<ul>
  <li>The product has a critical technical defect that our support team is unable to resolve within a reasonable timeframe.</li>
  <li>The product does not function as described in its documentation or live demo.</li>
  <li>You were charged due to a duplicate transaction or billing error.</li>
</ul>

<h2>2. Non-Refundable Situations</h2>
<p>Because our products are downloadable digital source code, refunds are generally not granted if you simply change your mind after downloading the codebase, or if the issue is caused by unsupported third-party modifications.</p>

<h2>3. How to Request a Refund</h2>
<p>All payments and refunds are processed by our Merchant of Record, <strong>Paddle.com</strong>. To request a refund, please email us at <a href="mailto:contact@sourcemonster.in">contact@sourcemonster.in</a> with your order ID and a brief description of the issue, or reach out directly through Paddle's buyer support. Approved refunds are credited back to your original payment method.</p>`;

export const DEFAULT_SUPPORT_HTML = `<h2>1. Scope of Support</h2>
<p><strong>SourceMonster</strong> provides technical support for all commercial boilerplates, source code products, and custom engineering deliverables. Support covers:</p>
<ul>
  <li>Assistance with initial installation, environment setup, and configuration.</li>
  <li>Bug fixes and resolution of defects in the original, unmodified codebase.</li>
  <li>Clarification on product features, architecture, and documentation.</li>
</ul>

<h2>2. What Is Not Covered</h2>
<p>Standard product support does not include custom feature development, third-party API integrations not included out of the box, or debugging issues introduced by custom modifications to the source code. Custom engineering can be requested separately.</p>

<h2>3. Support Channels &amp; Response Times</h2>
<p>You can reach our engineering support team via email at <a href="mailto:contact@sourcemonster.in">contact@sourcemonster.in</a>. We aim to respond to all support inquiries within <strong>1–2 business days</strong> (Monday–Friday).</p>`;

export const DEFAULT_MAINTENANCE_HTML = `<h2>1. Ongoing Updates &amp; Security Patches</h2>
<p><strong>SourceMonster</strong> actively maintains its commercial products and boilerplates to ensure compatibility with modern runtimes, frameworks, and security standards.</p>
<ul>
  <li><strong>Security &amp; Bug Fixes:</strong> Critical security patches and bug fixes are released promptly as minor or patch updates.</li>
  <li><strong>Dependency &amp; Framework Upgrades:</strong> Major framework and dependency updates are rolled out periodically with clear migration notes in the product changelog.</li>
</ul>

<h2>2. Scheduled Maintenance</h2>
<p>For hosted demos, licensing APIs, and customer portals, routine infrastructure maintenance is performed during low-traffic windows to minimize disruption. Any planned downtime exceeding 15 minutes is communicated in advance.</p>

<h2>3. End-of-Life &amp; Long-Term Support</h2>
<p>Older major versions of a product receive critical security patches for at least <strong>6 months</strong> following the release of a newer major version. For dedicated SLA or custom maintenance retainers, contact <a href="mailto:contact@sourcemonster.in">contact@sourcemonster.in</a>.</p>`;

const LEGAL_ENTRIES: Array<{ key: string; value: string }> = [
  { key: "legal_terms_html", value: DEFAULT_TERMS_HTML },
  { key: "legal_privacy_html", value: DEFAULT_PRIVACY_HTML },
  { key: "legal_refund_html", value: DEFAULT_REFUND_HTML },
  { key: "legal_support_html", value: DEFAULT_SUPPORT_HTML },
  { key: "legal_maintenance_html", value: DEFAULT_MAINTENANCE_HTML },
];

export async function seedLegalPages(options: { force?: boolean } = {}) {
  console.log("⚖️  Seeding legal pages...");

  for (const entry of LEGAL_ENTRIES) {
    const [existing] = await db
      .select()
      .from(siteSettings)
      .where(eq(siteSettings.key, entry.key))
      .limit(1);

    if (!existing) {
      await db.insert(siteSettings).values({
        key: entry.key,
        value: entry.value,
        updatedAt: new Date(),
      });
      console.log(`   ✅ Inserted ${entry.key}`);
    } else if (options.force || !existing.value.trim()) {
      await db
        .update(siteSettings)
        .set({ value: entry.value, updatedAt: new Date() })
        .where(eq(siteSettings.key, entry.key));
      console.log(`   🔄 Updated ${entry.key}`);
    } else {
      console.log(`   ⏭️  Skipped ${entry.key} (already populated)`);
    }
  }
}
