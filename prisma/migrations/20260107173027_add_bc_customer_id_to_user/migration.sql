/*
  Warnings:

  - A unique constraint covering the columns `[bcCustomerId]` on the table `User` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `bcCustomerId` to the `User` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "User" ADD COLUMN     "bcCustomerId" INTEGER NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "User_bcCustomerId_key" ON "User"("bcCustomerId");
