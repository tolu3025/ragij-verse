"use client";

import React from "react";
import katex from "katex";

function renderKatex(expr: string, displayMode: boolean): string {
  try {
    return katex.renderToString(expr.trim(), {
      displayMode,
      throwOnError: false,
      strict: false,
    });
  } catch {
    return expr;
  }
}

/**
 * Renders inline Markdown + LaTeX math ($...$, \(...\), `code`, **bold**, *italic*)
 * with zero raw asterisks or stray markdown syntax.
 */
function renderInlineNodes(text: string, keyPrefix: string): React.ReactNode[] {
  const tokenRe =
    /(\\\([\s\S]+?\\\)|\$(?!\s)([^$\n]+?)(?<!\s)\$|`[^`\n]+`|\*\*[^*\n]+?\*\*|__[^_\n]+?__|\*(?!\s)[^*\n]+?(?<!\s)\*)/g;

  const out: React.ReactNode[] = [];
  let last = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = tokenRe.exec(text)) !== null) {
    if (match.index > last) {
      out.push(<React.Fragment key={`${keyPrefix}-t-${idx++}`}>{text.slice(last, match.index)}</React.Fragment>);
    }

    const tok = match[0];
    if (tok.startsWith("\\(") && tok.endsWith("\\)")) {
      const html = renderKatex(tok.slice(2, -2), false);
      out.push(
        <span
          key={`${keyPrefix}-m-${idx++}`}
          className="rich-math-inline"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      );
    } else if (tok.startsWith("$") && tok.endsWith("$")) {
      const html = renderKatex(tok.slice(1, -1), false);
      out.push(
        <span
          key={`${keyPrefix}-m-${idx++}`}
          className="rich-math-inline"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      );
    } else if (tok.startsWith("`") && tok.endsWith("`")) {
      out.push(<code key={`${keyPrefix}-c-${idx++}`}>{tok.slice(1, -1)}</code>);
    } else if ((tok.startsWith("**") && tok.endsWith("**")) || (tok.startsWith("__") && tok.endsWith("__"))) {
      out.push(
        <strong key={`${keyPrefix}-b-${idx++}`}>{renderInlineNodes(tok.slice(2, -2), `${keyPrefix}-b${idx}`)}</strong>
      );
    } else if (tok.startsWith("*") && tok.endsWith("*")) {
      out.push(<em key={`${keyPrefix}-i-${idx++}`}>{renderInlineNodes(tok.slice(1, -1), `${keyPrefix}-i${idx}`)}</em>);
    } else {
      out.push(<React.Fragment key={`${keyPrefix}-r-${idx++}`}>{tok}</React.Fragment>);
    }

    last = match.index + tok.length;
  }

  if (last < text.length) {
    out.push(<React.Fragment key={`${keyPrefix}-e-${idx++}`}>{text.slice(last)}</React.Fragment>);
  }
  return out;
}

/**
 * Clean Markdown + KaTeX LaTeX message renderer for VERSE chat:
 * - Headings (#, ##, ###) without raw hashes
 * - Bullet & numbered lists without raw asterisks
 * - Inline & display LaTeX math via KaTeX
 * - Fenced & inline code blocks
 */
export function RichMessage({ text }: { text: string }) {
  if (!text) return null;

  // First split out fenced code blocks and display math blocks ($$...$$ or \[...\])
  const blockSplitRe = /(```[\s\S]*?```|\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\])/g;
  const segments = text.split(blockSplitRe);

  const blocks: React.ReactNode[] = [];
  let k = 0;

  for (const seg of segments) {
    if (!seg) continue;

    if (seg.startsWith("```") && seg.endsWith("```")) {
      const inner = seg.slice(3, -3).replace(/^[a-zA-Z0-9_-]+\n/, "");
      blocks.push(
        <pre key={`code-${k++}`} className="rich-pre">
          <code>{inner.trim()}</code>
        </pre>
      );
      continue;
    }

    if ((seg.startsWith("$$") && seg.endsWith("$$")) || (seg.startsWith("\\[") && seg.endsWith("\\]"))) {
      const expr = seg.slice(2, -2);
      const html = renderKatex(expr, true);
      blocks.push(
        <div
          key={`math-${k++}`}
          className="rich-math-block"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      );
      continue;
    }

    // Parse lines into headings, bullet lists, numbered lists, and paragraphs
    const lines = seg.split(/\r?\n/);
    let i = 0;
    while (i < lines.length) {
      const line = lines[i].trim();
      if (!line) {
        i++;
        continue;
      }

      // Headings: #, ##, ###
      const hMatch = /^(#{1,4})\s+(.+)$/.exec(line);
      if (hMatch) {
        const level = hMatch[1].length;
        blocks.push(
          <div key={`h-${k++}`} className={`rich-heading rich-h${Math.min(3, level)}`}>
            {renderInlineNodes(hMatch[2], `h-${k}`)}
          </div>
        );
        i++;
        continue;
      }

      // Unordered list: -, *, •
      if (/^[-*•]\s+/.test(line)) {
        const items: string[] = [];
        while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
          items.push(lines[i].trim().replace(/^[-*•]\s+/, ""));
          i++;
        }
        blocks.push(
          <ul key={`ul-${k++}`} className="rich-ul">
            {items.map((item, idx) => (
              <li key={idx}>{renderInlineNodes(item, `ul-${k}-${idx}`)}</li>
            ))}
          </ul>
        );
        continue;
      }

      // Ordered list: 1. 2. 3.
      if (/^\d+[.)]\s+/.test(line)) {
        const items: string[] = [];
        while (i < lines.length && /^\d+[.)]\s+/.test(lines[i].trim())) {
          items.push(lines[i].trim().replace(/^\d+[.)]\s+/, ""));
          i++;
        }
        blocks.push(
          <ol key={`ol-${k++}`} className="rich-ol">
            {items.map((item, idx) => (
              <li key={idx}>{renderInlineNodes(item, `ol-${k}-${idx}`)}</li>
            ))}
          </ol>
        );
        continue;
      }

      // Regular paragraph (merge consecutive plain lines)
      const paraLines: string[] = [];
      while (
        i < lines.length &&
        lines[i].trim() !== "" &&
        !/^(#{1,4})\s+/.test(lines[i].trim()) &&
        !/^[-*•]\s+/.test(lines[i].trim()) &&
        !/^\d+[.)]\s+/.test(lines[i].trim())
      ) {
        paraLines.push(lines[i].trim());
        i++;
      }
      blocks.push(
        <p key={`p-${k++}`} className="rich-p">
          {renderInlineNodes(paraLines.join(" "), `p-${k}`)}
        </p>
      );
    }
  }

  return <div className="rich-msg">{blocks}</div>;
}
