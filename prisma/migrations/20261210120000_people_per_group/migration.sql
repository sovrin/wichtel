-- People belong to one group now. Existing people and draws are not carried over: they start fresh, groups stay.
DELETE FROM "Assignment";
DELETE FROM "_Excludes";

-- DropIndex
DROP INDEX "_ParticipantGroups_B_index";

-- DropIndex
DROP INDEX "_ParticipantGroups_AB_unique";

-- DropTable
PRAGMA foreign_keys=off;
DROP TABLE "_ParticipantGroups";
PRAGMA foreign_keys=on;

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Participant" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Participant_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "Group" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
DROP TABLE "Participant";
ALTER TABLE "new_Participant" RENAME TO "Participant";
CREATE UNIQUE INDEX "Participant_groupId_name_key" ON "Participant"("groupId", "name");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
