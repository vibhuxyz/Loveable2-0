-- CreateTable
CREATE TABLE "site_templates" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "tags" TEXT[],
    "features" TEXT[],
    "video_url" TEXT,
    "skills" TEXT NOT NULL DEFAULT '',
    "color" TEXT NOT NULL DEFAULT 'from-lime/15 via-lime/5 to-transparent',
    "accent" TEXT NOT NULL DEFAULT 'text-lime',
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_published" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "site_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "showcase_items" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "copy" TEXT NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'VIDEO',
    "video_url" TEXT,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_published" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "showcase_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "uq_site_templates__slug" ON "site_templates"("slug");

-- CreateIndex
CREATE INDEX "idx_site_templates__is_published_sort_order" ON "site_templates"("is_published", "sort_order");

-- CreateIndex
CREATE INDEX "idx_showcase_items__is_published_sort_order" ON "showcase_items"("is_published", "sort_order");
