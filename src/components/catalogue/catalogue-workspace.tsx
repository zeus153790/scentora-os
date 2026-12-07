"use client";

import { useActionState } from "react";

import {
  initialCatalogueActionState,
  type CatalogueActionState,
} from "@/app/app/catalogue/action-state";
import {
  archiveCatalogueRecordAction,
  createBrandAction,
  createCategoryAction,
  createFragranceAction,
  createPriceAction,
  createVariantAction,
  updateBrandAction,
  updateCategoryAction,
  updateFragranceAction,
  updateVariantAction,
} from "@/app/app/catalogue/actions";
import type {
  CatalogListItem,
  CatalogView,
  CatalogueWorkspaceData,
} from "@/modules/catalog/application/catalog-read-service";
import {
  merchandisingSegments,
  productVariantTypes,
} from "@/modules/catalog/domain/catalog-variant";

const catalogueViews: readonly CatalogView[] = ["fragrances", "brands", "categories", "variants"];

export function CatalogueWorkspace({ data }: Readonly<{ data: CatalogueWorkspaceData }>) {
  return (
    <section className="catalogue-workspace" aria-label="Catalogue workspace">
      <header className="catalogue-hero">
        <div>
          <span className="status-pill">Live catalogue</span>
          <h2>Product & fragrance catalogue</h2>
          <p>
            Tenant-scoped master data, controlled variants, and append-only MMK prices. Changes are
            authorized and audited on the server.
          </p>
        </div>
        <a className="catalogue-primary-link" href="#catalogue-create">
          Add catalogue record
        </a>
      </header>

      <CatalogueNavigation activeView={data.query.view} />
      <CatalogueSearch query={data.query} />

      <div className="catalogue-layout">
        <div id="catalogue-create">
          <CreatePanel data={data} />
        </div>
        <CatalogueList data={data} />
      </div>
    </section>
  );
}

function CatalogueNavigation({ activeView }: Readonly<{ activeView: CatalogView }>) {
  return (
    <nav aria-label="Catalogue sections" className="catalogue-tabs">
      {catalogueViews.map((view) => (
        <a
          aria-current={activeView === view ? "page" : undefined}
          href={`/app/catalogue?view=${view}`}
          key={view}
        >
          {view === "fragrances" ? "Fragrances" : view[0]?.toUpperCase() + view.slice(1)}
        </a>
      ))}
    </nav>
  );
}

function CatalogueSearch({ query }: Readonly<{ query: CatalogueWorkspaceData["query"] }>) {
  return (
    <form action="/app/catalogue" className="catalogue-search" method="get">
      <input name="view" type="hidden" value={query.view} />
      <label>
        <span>Search</span>
        <input
          defaultValue={query.query}
          name="q"
          placeholder="Name, brand, or SKU"
          type="search"
        />
      </label>
      {query.view === "fragrances" ? (
        <label>
          <span>Segment</span>
          <select defaultValue={query.segment ?? ""} name="segment">
            <option value="">All segments</option>
            {merchandisingSegments.map((segment) => (
              <option key={segment} value={segment}>
                {segment}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      {query.view === "variants" ? (
        <label>
          <span>Variant type</span>
          <select defaultValue={query.variantType ?? ""} name="variantType">
            <option value="">All types</option>
            {productVariantTypes.map((variantType) => (
              <option key={variantType} value={variantType}>
                {variantType}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <label className="catalogue-checkbox">
        <input
          defaultChecked={query.includeArchived}
          name="includeArchived"
          type="checkbox"
          value="1"
        />
        <span>Include archived</span>
      </label>
      <button type="submit">Apply filters</button>
    </form>
  );
}

function CreatePanel({ data }: Readonly<{ data: CatalogueWorkspaceData }>) {
  switch (data.query.view) {
    case "brands":
      return <BrandForm />;
    case "categories":
      return <CategoryForm />;
    case "variants":
      return <VariantForm data={data} />;
    case "fragrances":
      return <FragranceForm data={data} />;
  }
}

function CatalogueList({ data }: Readonly<{ data: CatalogueWorkspaceData }>) {
  const { list, query } = data;
  return (
    <section className="catalogue-list-panel" aria-live="polite">
      <header className="catalogue-list-heading">
        <div>
          <p className="eyebrow">{query.view}</p>
          <h3>
            {list.total} matching record{list.total === 1 ? "" : "s"}
          </h3>
        </div>
        <span className="catalogue-page-status">
          Page {list.page} of {list.pageCount}
        </span>
      </header>

      {list.items.length === 0 ? (
        <div className="catalogue-empty-state">
          <strong>No {query.view} found</strong>
          <p>
            Create the first record for this tenant or adjust the filters. No sample records are
            shown.
          </p>
        </div>
      ) : (
        <div className="catalogue-record-list">
          {list.items.map((item) => (
            <CatalogueRecord data={data} item={item} key={item.id} />
          ))}
        </div>
      )}
      <Pagination query={query} result={list} />
    </section>
  );
}

function CatalogueRecord({
  data,
  item,
}: Readonly<{
  data: CatalogueWorkspaceData;
  item: CatalogListItem;
}>) {
  const entityType =
    data.query.view === "categories"
      ? "catalog_category"
      : data.query.view === "variants"
        ? "product_variant"
        : data.query.view === "brands"
          ? "brand"
          : "fragrance";

  return (
    <article className={item.archivedAt ? "catalogue-record is-archived" : "catalogue-record"}>
      <div>
        <div className="catalogue-record-title-row">
          <h4>{item.label}</h4>
          {item.archivedAt ? <span className="catalogue-archived-label">Archived</span> : null}
        </div>
        {item.detail ? <p>{item.detail}</p> : null}
        {item.metadata.length > 0 ? (
          <div className="catalogue-metadata">
            {item.metadata.map((value) => (
              <span key={value}>{value}</span>
            ))}
          </div>
        ) : null}
      </div>
      {!item.archivedAt ? (
        <details className="catalogue-edit-details">
          <summary>Edit</summary>
          <EditForm data={data} item={item} />
          <ArchiveForm entityType={entityType} id={item.id} />
        </details>
      ) : null}
    </article>
  );
}

function Pagination({
  query,
  result,
}: Readonly<{
  query: CatalogueWorkspaceData["query"];
  result: CatalogueWorkspaceData["list"];
}>) {
  if (result.pageCount <= 1) return null;

  const queryString = new URLSearchParams({
    ...(query.includeArchived ? { includeArchived: "1" } : {}),
    ...(query.query ? { q: query.query } : {}),
    ...(query.segment ? { segment: query.segment } : {}),
    ...(query.variantType ? { variantType: query.variantType } : {}),
    view: query.view,
  });
  const previous = new URLSearchParams(queryString);
  previous.set("page", String(Math.max(1, result.page - 1)));
  const next = new URLSearchParams(queryString);
  next.set("page", String(Math.min(result.pageCount, result.page + 1)));

  return (
    <nav aria-label="Catalogue pagination" className="catalogue-pagination">
      <a aria-disabled={result.page === 1} href={`/app/catalogue?${previous.toString()}`}>
        Previous
      </a>
      <a
        aria-disabled={result.page === result.pageCount}
        href={`/app/catalogue?${next.toString()}`}
      >
        Next
      </a>
    </nav>
  );
}

function BrandForm({ item }: Readonly<{ item?: CatalogListItem }>) {
  const [state, action, pending] = useActionState(
    item ? updateBrandAction : createBrandAction,
    initialCatalogueActionState,
  );
  return (
    <form action={action} className="catalogue-form">
      <FormHeading title={item ? "Edit brand" : "New brand"} />
      {item ? <input name="id" type="hidden" value={item.id} /> : null}
      <label>
        <span>Brand name</span>
        <input defaultValue={item?.label} name="name" required />
      </label>
      <label>
        <span>Country (optional)</span>
        <input defaultValue={stringValue(item?.editor.country)} name="country" />
      </label>
      <ActionFeedback state={state} />
      <button disabled={pending} type="submit">
        {pending ? "Saving…" : item ? "Save brand" : "Create brand"}
      </button>
    </form>
  );
}

function CategoryForm({ item }: Readonly<{ item?: CatalogListItem }>) {
  const [state, action, pending] = useActionState(
    item ? updateCategoryAction : createCategoryAction,
    initialCatalogueActionState,
  );
  return (
    <form action={action} className="catalogue-form">
      <FormHeading title={item ? "Edit category" : "New category"} />
      {item ? <input name="id" type="hidden" value={item.id} /> : null}
      <label>
        <span>Category name</span>
        <input defaultValue={item?.label} name="name" required />
      </label>
      <label>
        <span>Description (optional)</span>
        <textarea
          defaultValue={stringValue(item?.editor.description)}
          name="description"
          rows={3}
        />
      </label>
      <ActionFeedback state={state} />
      <button disabled={pending} type="submit">
        {pending ? "Saving…" : item ? "Save category" : "Create category"}
      </button>
    </form>
  );
}

function FragranceForm({
  data,
  item,
}: Readonly<{
  data: CatalogueWorkspaceData;
  item?: CatalogListItem;
}>) {
  const [state, action, pending] = useActionState(
    item ? updateFragranceAction : createFragranceAction,
    initialCatalogueActionState,
  );
  const selectedCategories = arrayValue(item?.editor.categoryIds);
  return (
    <form action={action} className="catalogue-form">
      <FormHeading title={item ? "Edit fragrance" : "New fragrance"} />
      {item ? <input name="id" type="hidden" value={item.id} /> : null}
      <label>
        <span>Fragrance name</span>
        <input defaultValue={item?.label} name="name" required />
      </label>
      <label>
        <span>Brand</span>
        <select defaultValue={stringValue(item?.editor.brandId)} name="brandId" required>
          <option value="">Select a brand</option>
          {data.brands.map((brand) => (
            <option key={brand.id} value={brand.id}>
              {brand.label}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span>Merchandising segment</span>
        <select defaultValue={stringValue(item?.editor.segment) || "UAE"} name="segment" required>
          {merchandisingSegments.map((segment) => (
            <option key={segment} value={segment}>
              {segment}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span>Categories</span>
        <select defaultValue={selectedCategories} multiple name="categoryIds">
          {data.categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.label}
            </option>
          ))}
        </select>
        <small>Use Command/Ctrl to select more than one category.</small>
      </label>
      <div className="catalogue-form-grid">
        <label>
          <span>Concentration</span>
          <input defaultValue={stringValue(item?.editor.concentration)} name="concentration" />
        </label>
        <label>
          <span>Scent family</span>
          <input defaultValue={stringValue(item?.editor.scentFamily)} name="scentFamily" />
        </label>
        <label>
          <span>Gender target</span>
          <input defaultValue={stringValue(item?.editor.genderTarget)} name="genderTarget" />
        </label>
      </div>
      <label>
        <span>Description</span>
        <textarea
          defaultValue={stringValue(item?.editor.description)}
          name="description"
          rows={3}
        />
      </label>
      <ActionFeedback state={state} />
      <button disabled={pending || data.brands.length === 0} type="submit">
        {pending ? "Saving…" : item ? "Save fragrance" : "Create fragrance"}
      </button>
      {data.brands.length === 0 ? <small>Create a brand before adding a fragrance.</small> : null}
    </form>
  );
}

function VariantForm({
  data,
  item,
}: Readonly<{
  data: CatalogueWorkspaceData;
  item?: CatalogListItem;
}>) {
  const [state, action, pending] = useActionState(
    item ? updateVariantAction : createVariantAction,
    initialCatalogueActionState,
  );
  return (
    <form action={action} className="catalogue-form">
      <FormHeading title={item ? "Edit variant" : "New variant"} />
      {item ? <input name="id" type="hidden" value={item.id} /> : null}
      <label>
        <span>SKU</span>
        <input defaultValue={item?.label} name="sku" required />
      </label>
      <label>
        <span>Variant type</span>
        <select
          defaultValue={stringValue(item?.editor.variantType) || "DECANT"}
          name="variantType"
          required
        >
          {productVariantTypes.map((variantType) => (
            <option key={variantType} value={variantType}>
              {variantType}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span>Fragrance</span>
        <select defaultValue={stringValue(item?.editor.fragranceId)} name="fragranceId">
          <option value="">Not applicable</option>
          {data.fragrances.map((fragrance) => (
            <option key={fragrance.id} value={fragrance.id}>
              {fragrance.label}
            </option>
          ))}
        </select>
        <small>Required for Retail, Tester, and Decant variants.</small>
      </label>
      <div className="catalogue-form-grid">
        <label>
          <span>Decant size (ML)</span>
          <select defaultValue={stringValue(item?.editor.volumeMl) || ""} name="volumeMl">
            <option value="">Not applicable</option>
            {[2, 5, 10, 30].map((volume) => (
              <option key={volume} value={volume}>
                {volume} ML
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>Packaging</span>
          <select defaultValue={stringValue(item?.editor.packagingType)} name="packagingType">
            <option value="">Not specified</option>
            {["RETAIL_BOX", "TESTER_BOX", "NO_BOX", "DECANT_ATOMIZER", "OTHER"].map(
              (packagingType) => (
                <option key={packagingType} value={packagingType}>
                  {packagingType}
                </option>
              ),
            )}
          </select>
        </label>
        <label>
          <span>Condition</span>
          <select
            defaultValue={stringValue(item?.editor.condition) || "SEALED"}
            name="condition"
            required
          >
            {["SEALED", "OPENED", "USED", "DAMAGED"].map((condition) => (
              <option key={condition} value={condition}>
                {condition}
              </option>
            ))}
          </select>
        </label>
      </div>
      <ActionFeedback state={state} />
      <button disabled={pending} type="submit">
        {pending ? "Saving…" : item ? "Save variant" : "Create variant"}
      </button>
      <small>
        Decants are enforced server-side and in the database as 2, 5, 10, or 30 ML only.
      </small>
    </form>
  );
}

function EditForm({
  data,
  item,
}: Readonly<{ data: CatalogueWorkspaceData; item: CatalogListItem }>) {
  switch (data.query.view) {
    case "brands":
      return <BrandForm item={item} />;
    case "categories":
      return <CategoryForm item={item} />;
    case "variants":
      return (
        <>
          <VariantForm data={data} item={item} />
          <PriceHistory entries={priceHistoryValue(item.editor.priceHistory)} />
          <PriceForm data={data} defaultVariantId={item.id} />
        </>
      );
    case "fragrances":
      return <FragranceForm data={data} item={item} />;
  }
}

function PriceHistory({
  entries,
}: Readonly<{
  entries: readonly { amount: string; validFrom: string; validTo: string | null }[];
}>) {
  return (
    <section className="catalogue-price-history" aria-label="Immutable MMK price history">
      <h3>MMK price history</h3>
      {entries.length === 0 ? (
        <p>No price has been added yet.</p>
      ) : (
        <ul>
          {entries.map((entry) => (
            <li key={`${entry.amount}-${entry.validFrom}`}>
              <strong>MMK {entry.amount}</strong>
              <span>Effective {new Date(entry.validFrom).toLocaleString()}</span>
              {entry.validTo ? <span>until {new Date(entry.validTo).toLocaleString()}</span> : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function PriceForm({
  data,
  defaultVariantId,
}: Readonly<{
  data: CatalogueWorkspaceData;
  defaultVariantId: string;
}>) {
  const [state, action, pending] = useActionState(createPriceAction, initialCatalogueActionState);
  return (
    <form action={action} className="catalogue-form catalogue-price-form">
      <FormHeading title="Add MMK price history entry" />
      <input name="variantId" type="hidden" value={defaultVariantId} />
      <label>
        <span>Amount (MMK)</span>
        <input inputMode="decimal" min="0" name="amount" required type="text" />
      </label>
      <label>
        <span>Valid from (optional)</span>
        <input name="validFrom" type="datetime-local" />
      </label>
      <label>
        <span>Valid to (optional)</span>
        <input name="validTo" type="datetime-local" />
      </label>
      <ActionFeedback state={state} />
      <button disabled={pending || data.fragrances.length === 0} type="submit">
        {pending ? "Saving…" : "Add immutable MMK price"}
      </button>
      <small>Prices are append-only. Correct a price by adding a new dated MMK entry.</small>
    </form>
  );
}

function ArchiveForm({ entityType, id }: Readonly<{ entityType: string; id: string }>) {
  const [state, action, pending] = useActionState(
    archiveCatalogueRecordAction,
    initialCatalogueActionState,
  );
  return (
    <form action={action} className="catalogue-archive-form">
      <input name="entityType" type="hidden" value={entityType} />
      <input name="id" type="hidden" value={id} />
      <ActionFeedback state={state} />
      <button disabled={pending} type="submit">
        {pending ? "Archiving…" : "Archive"}
      </button>
    </form>
  );
}

function FormHeading({ title }: Readonly<{ title: string }>) {
  return <h3>{title}</h3>;
}

function ActionFeedback({ state }: Readonly<{ state: CatalogueActionState }>) {
  if (state.status === "idle" || !state.message) return null;
  return (
    <p
      className={
        state.status === "success" ? "catalogue-feedback is-success" : "catalogue-feedback is-error"
      }
      role="status"
    >
      {state.message}
    </p>
  );
}

function stringValue(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function arrayValue(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

function priceHistoryValue(
  value: unknown,
): { amount: string; validFrom: string; validTo: string | null }[] {
  if (!Array.isArray(value)) return [];

  return value.flatMap((entry) => {
    if (typeof entry !== "object" || entry === null) return [];
    const record = entry as Record<string, unknown>;
    if (typeof record.amount !== "string" || typeof record.validFrom !== "string") return [];
    return [
      {
        amount: record.amount,
        validFrom: record.validFrom,
        validTo: typeof record.validTo === "string" ? record.validTo : null,
      },
    ];
  });
}
