import {
  getLocale,
  translate,
  type Language,
} from "@/lib/i18n";

type Attribute = {
  name: string;
  xp: number;
  color: string;
};

type Props = {
  attributes: Attribute[];
  language: Language;
};

const CODES = ["STR", "INT", "CHA", "CRE", "VIT"];

const CX = 160;
const CY = 145;
const RADIUS = 95;

function point(index: number, distance: number) {
  const angle =
    -Math.PI / 2 + index * Math.PI * 2 / 5;

  return {
    x: CX + Math.cos(angle) * distance,
    y: CY + Math.sin(angle) * distance,
  };
}

function polygon(fractions: number[]) {
  return fractions
    .map((fraction, index) => {
      const p = point(index, RADIUS * fraction);
      return p.x + "," + p.y;
    })
    .join(" ");
}

export default function GrowthRadar({
  attributes,
  language,
}: Props) {

  if (attributes.length !== 5) return null;

  const t = (zh: string, en: string) =>
    translate(language, zh, en);

  const format = (value: number) =>
    new Intl.NumberFormat(
      getLocale(language),
      { maximumFractionDigits: 2 }
    ).format(value);

  const values = attributes.map((attribute) => (
    Number.isFinite(attribute.xp)
      ? Math.max(0, attribute.xp)
      : 0
  ));

  const maxXp = Math.max(
    50,
    Math.ceil(Math.max(...values) / 50) * 50
  );

  const fractions =
    values.map((xp) => xp / maxXp);

  return (
    <figure className="rounded-xl border border-[#D6C4A6] bg-[#FFF8E9] p-3">

      <svg
        viewBox="0 0 320 290"
        role="img"
        aria-label={
          t(
            "五维累计经验图",
            "Five-attribute lifetime XP chart"
          )
          + ": "
          + attributes.map(
            (attribute, index) =>
              attribute.name + " " +
              format(values[index]) + " XP"
          ).join(", ")
        }
        className="mx-auto h-auto w-full max-w-xs"
      >

        {[1, 0.75, 0.5, 0.25].map((level) => (
          <polygon
            key={level}
            points={polygon([
              level, level, level, level, level
            ])}
            fill={level === 1 ? "#F2E7CA" : "none"}
            stroke="#D6C4A6"
            strokeWidth="1"
          />
        ))}

        {attributes.map((attribute, index) => {
          const endpoint = point(index, RADIUS);
          const label = point(index, RADIUS + 30);

          return (
            <g key={CODES[index]}>

              <line
                x1={CX}
                y1={CY}
                x2={endpoint.x}
                y2={endpoint.y}
                stroke="#D6C4A6"
              />

              <text
                x={label.x}
                y={label.y}
                textAnchor="middle"
                dominantBaseline="middle"
                fill="#594637"
                fontSize="12"
                fontWeight="600"
              >
                {CODES[index]}
              </text>

              <text
                x={label.x}
                y={label.y + 15}
                textAnchor="middle"
                dominantBaseline="middle"
                fill={attribute.color}
                fontSize="10"
              >
                {format(values[index])}
              </text>

            </g>
          );
        })}

        <polygon
          points={polygon(fractions)}
          fill="#84A86B"
          fillOpacity="0.30"
          stroke="#527D49"
          strokeWidth="2"
          strokeLinejoin="round"
        />

        {attributes.map((attribute, index) => {
          const position = point(
            index,
            RADIUS * fractions[index]
          );

          return (
            <circle
              key={CODES[index]}
              cx={position.x}
              cy={position.y}
              r="4"
              fill={attribute.color}
              stroke="#FFF8E9"
              strokeWidth="1.5"
            />
          );
        })}

      </svg>

      <figcaption className="text-center text-xs text-[#79664D]">
        {t(
          "累计属性经验 · 刻度上限 ",
          "Lifetime attribute XP · Scale "
        )}
        {format(maxXp)} XP
      </figcaption>

    </figure>
  );
}
