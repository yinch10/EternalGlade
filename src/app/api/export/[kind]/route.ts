
import { createClient } from "@/lib/supabase/server";

type CsvRow = Record<string, unknown>;

const exportConfigs = {
  quests: {
    table: "player_quests",
    cursor: "id",
    fields: [
      "id",
      "template_id",
      "title_zh",
      "title_en",
      "description_zh",
      "description_en",
      "difficulty",
      "quest_type",
      "primary_attribute",
      "secondary_attribute",
      "status",
      "raw_xp",
      "awarded_xp",
      "accepted_at",
      "completed_at",
      "reward_day",
      "expires_at",
      "focus_state",
      "focus_target_seconds",
      "focus_elapsed_ms",
      "recurrence_id",
      "recurrence_period",
    ],
  },

  journal: {
    table: "adventure_journal",
    cursor: "id",
    fields: [
      "id",
      "event_type",
      "payload",
      "occurred_at",
    ],
  },

  titles: {
    table: "player_titles",
    cursor: "title_id",
    fields: [
      "title_id",
      "first_unlocked_at",
      "title_zh",
      "title_en",
      "required_level",
    ],
  },

  revocations: {
    table: "quest_completion_revocations",
    cursor: "id",
    fields: [
      "id",
      "quest_id",
      "quest_title",
      "original_completed_at",
      "original_reward_day",
      "original_awarded_xp",
      "net_xp_change",
      "revoked_at",
    ],
  },
} as const;

type ExportKind = keyof typeof exportConfigs;

// Format individual CSV cells safely.

function csvCell(value: unknown): string {
  if (value === null || value === undefined) {
    return '""';
  }

  let text =
    typeof value === "object"
      ? JSON.stringify(value)
      : String(value);

  // Reduce spreadsheet formula injection risks.

  if (
    typeof value === "string" &&
    (
      /^[\s]*[=+\-@＝＋－＠]/u.test(text) ||
      /^[\t\r\n]/.test(text)
    )
  ) {
    text = "'" + text;
  }

  return `"${text.replace(/"/g, '""')}"`;
}

function createCsv(
  fields: readonly string[],
  rows: CsvRow[]
) {
  const lines = [
    fields.map(csvCell).join(","),

    ...rows.map((row) =>
      fields
        .map((field) => csvCell(row[field]))
        .join(",")
    ),
  ];

  // UTF-8 BOM for Excel compatibility.

  return "\uFEFF" + lines.join("\r\n");
}

function errorResponse(
  message: string,
  status: number
) {
  return new Response(message, {
    status,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function GET(
  _request: Request,
  { params }: {
    params: Promise<{ kind: string }>;
  }
) {
  const { kind } = await params;

  if (
    !Object.prototype.hasOwnProperty.call(
      exportConfigs,
      kind
    )
  ) {
    return errorResponse(
      "Unknown export type / 无效的导出类型",
      404
    );
  }

  const exportKind = kind as ExportKind;
  const config = exportConfigs[exportKind];

  try {
    const supabase = await createClient();

    // Verify the authenticated player.

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (
      authError ||
      !user ||
      !user.email_confirmed_at
    ) {
      return errorResponse(
        "Authentication required / 请先登录",
        401
      );
    }

    const rows: CsvRow[] = [];

    let cursor: string | null = null;

    const batchSize = 500;

    const selectFields =
      exportKind === "titles"
        ? "title_id,first_unlocked_at,title_definitions(title_zh,title_en,required_level)"
        : config.fields.join(",");

    // Read all records in batches.

    while (true) {
      const query = supabase
        .from(config.table)
        .select(selectFields)
        .eq("player_id", user.id)
        .order(config.cursor, {
          ascending: true,
        })
        .limit(batchSize);

      const { data, error } =
        cursor === null
          ? await query
          : await query.gt(
              config.cursor,
              cursor
            );

      if (error) {
        console.warn(
          "CSV export error:",
          error.code
        );

        return errorResponse(
          "Unable to export data / 暂时无法导出资料",
          500
        );
      }

      const batch =
        (data ?? []) as unknown as CsvRow[];

      if (batch.length === 0) break;

      for (const row of batch) {
        if (exportKind === "titles") {
          const relation =
            row.title_definitions;

          const title = (
            Array.isArray(relation)
              ? relation[0]
              : relation
          ) as CsvRow | null;

          rows.push({
            ...row,
            title_zh: title?.title_zh,
            title_en: title?.title_en,
            required_level:
              title?.required_level,
          });
        } else {
          rows.push(row);
        }
      }

      const nextCursor = String(
        batch[batch.length - 1][config.cursor]
      );

      if (
        nextCursor === cursor ||
        !nextCursor ||
        nextCursor === "undefined" ||
        nextCursor === "null"
      ) {
        return errorResponse(
          "Export pagination failed",
          500
        );
      }

      cursor = nextCursor;
    }

    const csv = createCsv(
      config.fields,
      rows
    );

    const date = new Date()
      .toISOString()
      .slice(0, 10);

    const filename =
      `EternalGlade-${exportKind}-${date}.csv`;

    return new Response(csv, {
      status: 200,
      headers: {
        "Content-Type":
          "text/csv; charset=utf-8",

        "Content-Disposition":
          `attachment; filename="${filename}"`,

        "Cache-Control":
          "private, no-store",

        "X-Content-Type-Options":
          "nosniff",
      },
    });

  } catch {
    return errorResponse(
      "Export failed / 导出失败",
      500
    );
  }
}
