-- AlterTable
ALTER TABLE "users" ADD COLUMN     "streaming_providers" INTEGER[] DEFAULT ARRAY[]::INTEGER[];
