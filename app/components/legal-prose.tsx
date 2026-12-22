import Link from "next/link";
import { tokenizeLegalText } from "@/lib/legal";

function LinkedAddress({ href, text }: { href: string; text: string }) {
  const pieces = text.split("/");
  const body = pieces.map((piece, index) => (
    <span key={`${piece}-${index}`}>
      {index > 0 ? (
        <>
          <wbr />/
        </>
      ) : null}
      {piece}
    </span>
  ));
  const className = "underline underline-offset-4";
  if (href.startsWith("mailto:")) return <a href={href} className={className}>{body}</a>;
  if (href.startsWith("/")) {
    return (
      <Link href={href} className={className}>
        {body}
      </Link>
    );
  }
  return (
    <a href={href} className={className} rel="noopener noreferrer" target="_blank">
      {body}
    </a>
  );
}

/** Renders a legal paragraph with its contact and web addresses linked. */
export function LegalProse({ text }: { text: string }) {
  return (
    <>
      {tokenizeLegalText(text).map((token, index) => {
        if (token.kind === "link") {
          return <LinkedAddress key={index} href={token.href} text={token.text} />;
        }
        return <span key={index}>{token.text}</span>;
      })}
    </>
  );
}
