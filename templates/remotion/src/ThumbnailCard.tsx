import React from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";
import { resolved } from "./cuerex/config";
import { thumbnailData } from "./data/thumbnailData";

const JP_FONT =
  '"Hiragino Kaku Gothic ProN", "Noto Sans JP", "Yu Gothic", "Meiryo", sans-serif';

/**
 * A static title/thumbnail card. Rendered to a still PNG via
 *   npx remotion still ThumbnailCard public/source/thumbnail.png
 * then used as the first (image) clip of the base timeline. Content is data
 * (src/data/thumbnailData.ts) so it's templatable across projects.
 */
export const ThumbnailCard: React.FC = () => {
  const d = thumbnailData;
  const titleSize = Math.round(resolved.height * 0.085 * (d.titleScale ?? 1));
  const subSize = Math.round(resolved.height * 0.038);
  const fg = d.fg ?? "#ffffff";
  const accent = d.accent ?? "#ffd54f";
  const lines: { text: string; color?: string }[] =
    d.titleLines ?? d.title.split("\n").map((t) => ({ text: t }));
  const toStatic = (p: string) =>
    p.startsWith("public/") ? staticFile(p.slice("public/".length)) : staticFile(p);
  const bgImg = d.image ? toStatic(d.image) : null;
  const charImg = d.character ? toStatic(d.character) : null;
  const speechSize = Math.round(resolved.height * 0.06);

  return (
    <AbsoluteFill style={{ background: d.bg, fontFamily: JP_FONT }}>
      {bgImg && (
        <Img
          src={bgImg}
          style={{
            position: "absolute",
            width: "100%",
            height: "100%",
            objectFit: "cover",
            opacity: 0.5,
          }}
        />
      )}
      <AbsoluteFill
        style={{
          justifyContent: "center",
          alignItems: "center",
          padding: "8%",
          textAlign: "center",
        }}
      >
        {d.accent && (
          <div
            style={{
              width: 120,
              height: 10,
              background: d.accent,
              borderRadius: 6,
              marginBottom: 40,
            }}
          />
        )}
        <div
          style={{
            fontWeight: 900,
            fontSize: titleSize,
            lineHeight: 1.25,
            textAlign: "center",
          }}
        >
          {lines.map((line, i) => (
            <div key={i} style={{ color: line.color ?? fg }}>
              {line.text}
            </div>
          ))}
        </div>
        {d.subtitle && (
          <div
            style={{
              color: accent,
              fontWeight: 800,
              fontSize: subSize,
              marginTop: 36,
            }}
          >
            {d.subtitle}
          </div>
        )}
        {/* Large bubble + image character */}
        {d.character && d.speech && (
          <div style={{ position: "relative", marginTop: 56 }}>
            <div
              style={{
                background: "#ffffff",
                color: accent,
                fontWeight: 900,
                fontSize: speechSize,
                padding: "0.4em 0.8em",
                borderRadius: 28,
                border: `6px solid ${accent}`,
                boxShadow: "0 10px 28px rgba(0,0,0,0.18)",
                whiteSpace: "nowrap",
              }}
            >
              {d.speech}
            </div>
            <div
              style={{
                position: "absolute",
                left: "50%",
                bottom: -22,
                transform: "translateX(-50%)",
                width: 0,
                height: 0,
                borderLeft: "20px solid transparent",
                borderRight: "20px solid transparent",
                borderTop: `24px solid ${accent}`,
              }}
            />
          </div>
        )}
        {charImg && (
          <Img
            src={charImg}
            style={{
              width: resolved.width * 0.62,
              height: "auto",
              marginTop: 56,
              borderRadius: 18,
            }}
          />
        )}
      </AbsoluteFill>

      {/* Discreet corner badge (no character): just the hook label */}
      {!d.character && d.speech && (
        <div
          style={{
            position: "absolute",
            right: "6%",
            bottom: "7%",
            background: "#ffffff",
            color: accent,
            fontFamily: JP_FONT,
            fontWeight: 900,
            fontSize: Math.round(resolved.height * 0.032),
            padding: "0.32em 0.8em",
            borderRadius: 16,
            border: `4px solid ${accent}`,
            boxShadow: "0 6px 16px rgba(0,0,0,0.12)",
            whiteSpace: "nowrap",
          }}
        >
          {d.speech}
        </div>
      )}
    </AbsoluteFill>
  );
};
