import { OWNER_FIELD, type Entity } from "@repo/contracts";
import { CONNECT_IMPORT_LINE, modelImportLine, routeSchemaParts, toSlug, zodObjectBody, type RouteSchemaOptions } from "../generate";
import { MAX_OWNED_ITEMS, OWNER_IMPORT_LINE } from "./constants";

function clientFields(entity: Entity): string {
  return zodObjectBody(entity.fields.filter((field) => field.name !== OWNER_FIELD));
}

function schemaFor(entity: Entity, isPartial: boolean, options: RouteSchemaOptions) {
  return routeSchemaParts({
    schemaName: `${entity.name}${isPartial ? "Update" : "Input"}`,
    fieldsBody: clientFields(entity),
    slug: toSlug(entity.name),
    isPartial,
    schemaSource: options.schemaSource ?? "inline",
  });
}

function importBlock(entity: Entity, schema: ReturnType<typeof schemaFor>, leading: readonly string[]): string {
  return [...leading, 'import { NextResponse } from "next/server";', ...schema.zodImport, CONNECT_IMPORT_LINE, OWNER_IMPORT_LINE, modelImportLine(entity), ...schema.contractImport].join("\n");
}

function invalidPayload(entity: Entity): string {
  return `NextResponse.json(
      { error: { code: "INVALID_REQUEST", message: "Invalid ${entity.name} payload", details: parsed.error.flatten() } },
      { status: 400 },
    )`;
}

export function ownedCollectionRouteSource(entity: Entity, options: RouteSchemaOptions = {}): string {
  const schema = schemaFor(entity, false, options);
  return `${importBlock(entity, schema, [])}

const MAX_ITEMS = ${MAX_OWNED_ITEMS};

${schema.definition}export async function GET() {
  await connectDb();
  const ${OWNER_FIELD} = await currentOwnerId();
  const items = await ${entity.name}.find({ ${OWNER_FIELD} }).sort({ createdAt: -1 }).limit(MAX_ITEMS);
  return NextResponse.json({ items });
}

export async function POST(request: Request) {
  const parsed = ${entity.name}Input.safeParse(await request.json());
  if (!parsed.success) {
    return ${invalidPayload(entity)};
  }
  await connectDb();
  const ${OWNER_FIELD} = await currentOwnerId();
  const item = await ${entity.name}.create({ ...parsed.data, ${OWNER_FIELD} });
  return NextResponse.json(item, { status: 201 });
}
`;
}

export function ownedItemRouteSource(entity: Entity, options: RouteSchemaOptions = {}): string {
  const schema = schemaFor(entity, true, options);
  return `${importBlock(entity, schema, ['import { isValidObjectId } from "mongoose";'])}

${schema.definition}type RouteContext = { params: Promise<{ id: string }> };

function notFound() {
  return NextResponse.json({ error: { code: "NOT_FOUND", message: "${entity.name} not found" } }, { status: 404 });
}

export async function GET(_request: Request, { params }: RouteContext) {
  const { id } = await params;
  if (!isValidObjectId(id)) return notFound();
  await connectDb();
  const item = await ${entity.name}.findOne({ _id: id, ${OWNER_FIELD}: await currentOwnerId() });
  return item ? NextResponse.json(item) : notFound();
}

export async function PATCH(request: Request, { params }: RouteContext) {
  const { id } = await params;
  if (!isValidObjectId(id)) return notFound();
  const parsed = ${entity.name}Update.safeParse(await request.json());
  if (!parsed.success) {
    return ${invalidPayload(entity)};
  }
  await connectDb();
  const filter = { _id: id, ${OWNER_FIELD}: await currentOwnerId() };
  const item = await ${entity.name}.findOneAndUpdate(filter, parsed.data, { new: true, runValidators: true });
  return item ? NextResponse.json(item) : notFound();
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  const { id } = await params;
  if (!isValidObjectId(id)) return notFound();
  await connectDb();
  const deleted = await ${entity.name}.findOneAndDelete({ _id: id, ${OWNER_FIELD}: await currentOwnerId() });
  return deleted ? new NextResponse(null, { status: 204 }) : notFound();
}
`;
}
