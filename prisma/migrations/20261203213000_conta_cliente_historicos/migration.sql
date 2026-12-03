
ALTER TABLE "Order"
ADD COLUMN "userId" TEXT;

CREATE INDEX "Order_userId_idx"
ON "Order"("userId");

ALTER TABLE "Order"
ADD CONSTRAINT "Order_userId_fkey"
FOREIGN KEY ("userId")
REFERENCES "User"("id")
ON DELETE SET NULL
ON UPDATE CASCADE;


-- 2. CRIAR HISTÓRICO DE ACTIVIDADES

CREATE TABLE "UserActivity" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UserActivity_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "UserActivity_userId_createdAt_idx"
ON "UserActivity"("userId", "createdAt");

CREATE INDEX "UserActivity_action_idx"
ON "UserActivity"("action");

ALTER TABLE "UserActivity"
ADD CONSTRAINT "UserActivity_userId_fkey"
FOREIGN KEY ("userId")
REFERENCES "User"("id")
ON DELETE CASCADE
ON UPDATE CASCADE;


-- 3. CRIAR HISTÓRICO DE PAGAMENTOS

CREATE TYPE "PaymentStatus" AS ENUM (
    'PENDENTE',
    'PROCESSANDO',
    'PAGO',
    'FALHOU',
    'CANCELADO',
    'REEMBOLSADO'
);

CREATE TABLE "Payment" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'MZN',
    "method" TEXT,
    "status" "PaymentStatus" NOT NULL DEFAULT 'PENDENTE',
    "providerReference" TEXT,
    "notes" TEXT,
    "paidAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Payment_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Payment_orderId_idx"
ON "Payment"("orderId");

CREATE INDEX "Payment_status_idx"
ON "Payment"("status");

CREATE INDEX "Payment_createdAt_idx"
ON "Payment"("createdAt");

ALTER TABLE "Payment"
ADD CONSTRAINT "Payment_orderId_fkey"
FOREIGN KEY ("orderId")
REFERENCES "Order"("id")
ON DELETE CASCADE
ON UPDATE CASCADE;


-- 4. CRIAR PRODUTOS FAVORITOS

CREATE TABLE "Favorite" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Favorite_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Favorite_userId_productId_key"
ON "Favorite"("userId", "productId");

CREATE INDEX "Favorite_userId_idx"
ON "Favorite"("userId");

CREATE INDEX "Favorite_productId_idx"
ON "Favorite"("productId");

ALTER TABLE "Favorite"
ADD CONSTRAINT "Favorite_userId_fkey"
FOREIGN KEY ("userId")
REFERENCES "User"("id")
ON DELETE CASCADE
ON UPDATE CASCADE;

ALTER TABLE "Favorite"
ADD CONSTRAINT "Favorite_productId_fkey"
FOREIGN KEY ("productId")
REFERENCES "Product"("id")
ON DELETE CASCADE
ON UPDATE CASCADE;
