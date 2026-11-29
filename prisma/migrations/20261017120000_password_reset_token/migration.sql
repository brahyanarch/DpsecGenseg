CREATE TABLE "password_reset_token" (
    "idPasswordResetToken" SERIAL NOT NULL,
    "idUser" INTEGER NOT NULL,
    "cTokenHash" TEXT NOT NULL,
    "dExpiresAt" TIMESTAMP(3) NOT NULL,
    "dUsedAt" TIMESTAMP(3),
    "dCreatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "password_reset_token_pkey" PRIMARY KEY ("idPasswordResetToken")
);

CREATE UNIQUE INDEX "password_reset_token_cTokenHash_key" ON "password_reset_token"("cTokenHash");
CREATE INDEX "password_reset_token_idUser_dUsedAt_dExpiresAt_idx" ON "password_reset_token"("idUser", "dUsedAt", "dExpiresAt");

ALTER TABLE "password_reset_token" ADD CONSTRAINT "password_reset_token_idUser_fkey"
    FOREIGN KEY ("idUser") REFERENCES "user"("idUser") ON DELETE CASCADE ON UPDATE CASCADE;
