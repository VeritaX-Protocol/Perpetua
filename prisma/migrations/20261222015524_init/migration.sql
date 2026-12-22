-- CreateTable
CREATE TABLE "Nodo" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "padreId" INTEGER,
    "tipo" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "destino" TEXT,
    "url" TEXT,
    "bytes" INTEGER NOT NULL DEFAULT 0,
    "mime" TEXT,
    "sha256" TEXT,
    "costoWinc" TEXT,
    "corsOk" BOOLEAN,
    "creado" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Nodo_padreId_fkey" FOREIGN KEY ("padreId") REFERENCES "Nodo" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "Nodo_padreId_nombre_key" ON "Nodo"("padreId", "nombre");
