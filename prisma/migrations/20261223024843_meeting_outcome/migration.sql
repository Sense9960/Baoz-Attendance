-- CreateEnum
CREATE TYPE "MeetingOutcome" AS ENUM ('INVITED', 'DISMISSED');

-- AlterTable
ALTER TABLE "MeetingRequest" ADD COLUMN     "outcome" "MeetingOutcome",
ADD COLUMN     "resolvedAt" TIMESTAMP(3);
