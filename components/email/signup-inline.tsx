/**
 * An always-visible email form, filled in by public/email-signup.js (loaded in
 * the root layout). The element stays empty until the script mounts the form
 * inside it, so it renders nothing on the server and needs no client code.
 */
export function EmailSignupInline({
  source,
  title,
  body,
  cta,
  className,
}: {
  readonly source: string;
  readonly title?: string;
  readonly body?: string;
  readonly cta?: string;
  readonly className?: string;
}) {
  return (
    <div
      data-email-signup-inline=""
      data-source={source}
      data-title={title}
      data-body={body}
      data-cta={cta}
      className={className}
    />
  );
}
