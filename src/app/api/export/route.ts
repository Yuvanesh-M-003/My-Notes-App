import { withUser } from "@/lib/server/handler";
import { getNotesTree } from "@/lib/server/notes-repo";

export const dynamic = "force-dynamic";

// Versioned export format (mirrors the Drive backup JSON in a native build).
export const GET = withUser(async (_req, { userId }) => {
  const notes = await getNotesTree(userId);
  const payload = {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    notes,
  };
  return new Response(JSON.stringify(payload, null, 2), {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="mynotes-backup-${Date.now()}.json"`,
    },
  });
});
