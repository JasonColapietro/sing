import Image from "next/image";

/**
 * Supplied plain partner artwork. Badge and caption intentionally have no links.
 *
 * Kept prominent (the artwork at full size on its own white plate, centred
 * under the footer on every page) but on the house palette: the paper panel,
 * the body face, an ink title and a gold hairline, where it used to be the one
 * cool-grey, system-ui block on the site.
 */
export function GoogleCloudPartnerBadge() {
  return (
    <aside
      data-suede-cloud-partner
      aria-label="Google Cloud partnership"
      className="w-full border-t border-line bg-panel px-4 pb-12 pt-8 text-center text-sm leading-relaxed text-mut sm:px-6 sm:pb-16"
    >
      <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-center gap-x-8 gap-y-4">
        <div className="max-w-full rounded-lg border border-line bg-white px-[18px] py-3">
          <Image
            src="/google-cloud-partner.png"
            alt="Google Cloud Partner"
            width={724}
            height={256}
            className="block h-auto w-[232px] max-w-full"
          />
        </div>
        <p className="m-0 max-w-[390px] sm:text-left">
          <strong className="mb-1 flex items-center justify-center gap-2.5 text-base font-extrabold text-ink before:h-px before:w-6 before:shrink-0 before:bg-amber before:content-[''] sm:justify-start">
            Suede · Google Cloud Partner
          </strong>
          Through JC Investment Group LLC, with suedeai.ai as its verified
          domain. Google Cloud partner since September 2025.
        </p>
      </div>
    </aside>
  );
}
