-- CreateEnum
CREATE TYPE "PixKeyType" AS ENUM ('CPF', 'CNPJ', 'PHONE', 'EMAIL', 'EVP');

-- AlterTable
ALTER TABLE "PixConfig" ADD COLUMN     "keyType" "PixKeyType" NOT NULL DEFAULT 'CNPJ';
