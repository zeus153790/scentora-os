"use client";

import { useMemo, useState } from "react";

import { AppShell } from "@/components/app-shell/app-shell";
import { useLocale } from "@/components/providers/locale-provider";
import {
  launchDecantVolumesMl,
  merchandisingSegments,
  productVariantTypes,
  validateCatalogVariantDraft,
  type ProductVariantType,
} from "@/modules/catalog/domain/catalog-variant";
import { getGoodsReceiptPostingGate } from "@/modules/inventory/domain/goods-receipt";

type WorkspaceSection = "dashboard" | "catalog" | "inventory" | "receiving";

const sectionDefinitions: ReadonlyArray<{
  readonly id: WorkspaceSection;
  readonly icon: string;
  readonly navigationKey:
    | "navigation.dashboard"
    | "navigation.catalog"
    | "navigation.inventory"
    | "navigation.receiving";
}> = [
  { id: "dashboard", icon: "◇", navigationKey: "navigation.dashboard" },
  { id: "catalog", icon: "◈", navigationKey: "navigation.catalog" },
  { id: "inventory", icon: "▤", navigationKey: "navigation.inventory" },
  { id: "receiving", icon: "↓", navigationKey: "navigation.receiving" },
];

const variantLabelKeys: Record<
  ProductVariantType,
  | "catalog.decant"
  | "catalog.retailBottle"
  | "catalog.testerBottle"
  | "catalog.discoverySet"
  | "catalog.packagingSupply"
  | "catalog.otherSupply"
> = {
  DECANT: "catalog.decant",
  RETAIL_BOTTLE: "catalog.retailBottle",
  TESTER_BOTTLE: "catalog.testerBottle",
  DISCOVERY_SET: "catalog.discoverySet",
  PACKAGING_SUPPLY: "catalog.packagingSupply",
  OTHER_SUPPLY: "catalog.otherSupply",
};

/**
 * A deliberately no-data workspace for the first operational slice. It lets
 * an authenticated operator review the approved catalogue and receipt guards
 * without fabricating business records or bypassing the pending secure runtime.
 */
export function OperationsWorkspace() {
  const { t } = useLocale();
  const [section, setSection] = useState<WorkspaceSection>("dashboard");
  const [fragranceName, setFragranceName] = useState("");
  const [segment, setSegment] = useState<(typeof merchandisingSegments)[number]>("UAE");
  const [variantType, setVariantType] = useState<ProductVariantType>("DECANT");
  const [volumeMl, setVolumeMl] = useState<(typeof launchDecantVolumesMl)[number]>(2);
  const [purchaseOrderReference, setPurchaseOrderReference] = useState("");
  const [fxApproved, setFxApproved] = useState(false);

  const catalogDraft = useMemo(
    () =>
      validateCatalogVariantDraft({
        fragranceName,
        segment,
        variantType,
        volumeMl: variantType === "DECANT" ? volumeMl : undefined,
      }),
    [fragranceName, segment, variantType, volumeMl],
  );
  const receiptGate = getGoodsReceiptPostingGate({
    purchaseOrderReference,
    fxApproved,
    runtimeAvailable: false,
  });

  const navigation = sectionDefinitions.map((item) => (
    <button
      aria-current={section === item.id ? "page" : undefined}
      className="app-navigation-button"
      key={item.id}
      onClick={() => setSection(item.id)}
      type="button"
    >
      <span aria-hidden="true">{item.icon}</span>
      {t(item.navigationKey)}
    </button>
  ));

  return (
    <AppShell heading={t("workspace.heading")} navigation={navigation}>
      <section className="operations-workspace" aria-live="polite">
        {section === "dashboard" ? <Dashboard onChoose={setSection} /> : null}
        {section === "catalog" ? (
          <CatalogWorkspace
            fragranceName={fragranceName}
            onFragranceNameChange={setFragranceName}
            onSegmentChange={setSegment}
            onVariantTypeChange={setVariantType}
            onVolumeChange={setVolumeMl}
            result={catalogDraft}
            segment={segment}
            variantType={variantType}
            volumeMl={volumeMl}
          />
        ) : null}
        {section === "inventory" ? <InventoryWorkspace /> : null}
        {section === "receiving" ? (
          <ReceivingWorkspace
            fxApproved={fxApproved}
            gate={receiptGate}
            onFxApprovedChange={setFxApproved}
            onPurchaseOrderReferenceChange={setPurchaseOrderReference}
            purchaseOrderReference={purchaseOrderReference}
          />
        ) : null}
      </section>
    </AppShell>
  );

  function Dashboard({ onChoose }: Readonly<{ onChoose: (next: WorkspaceSection) => void }>) {
    return (
      <>
        <div className="workspace-hero">
          <span className="status-pill">{t("workspace.safePreview")}</span>
          <h2>{t("dashboard.heading")}</h2>
          <p>{t("dashboard.body")}</p>
        </div>

        <div className="workspace-stage-grid">
          <article className="workspace-stage-card">
            <span className="workspace-stage-number">01</span>
            <h3>{t("dashboard.catalogTitle")}</h3>
            <p>{t("dashboard.catalogBody")}</p>
            <button onClick={() => onChoose("catalog")} type="button">
              {t("dashboard.openCatalog")}
            </button>
          </article>
          <article className="workspace-stage-card">
            <span className="workspace-stage-number">02</span>
            <h3>{t("dashboard.inventoryTitle")}</h3>
            <p>{t("dashboard.inventoryBody")}</p>
            <button onClick={() => onChoose("inventory")} type="button">
              {t("dashboard.openInventory")}
            </button>
          </article>
          <article className="workspace-stage-card">
            <span className="workspace-stage-number">03</span>
            <h3>{t("dashboard.receivingTitle")}</h3>
            <p>{t("dashboard.receivingBody")}</p>
            <button onClick={() => onChoose("receiving")} type="button">
              {t("dashboard.openReceiving")}
            </button>
          </article>
        </div>

        <aside className="workspace-notice">
          <strong>{t("workspace.boundaryTitle")}</strong>
          <p>{t("workspace.boundaryBody")}</p>
        </aside>
      </>
    );
  }

  function CatalogWorkspace({
    fragranceName: nextFragranceName,
    onFragranceNameChange,
    onSegmentChange,
    onVariantTypeChange,
    onVolumeChange,
    result,
    segment: nextSegment,
    variantType: nextVariantType,
    volumeMl: nextVolumeMl,
  }: Readonly<{
    fragranceName: string;
    onFragranceNameChange: (next: string) => void;
    onSegmentChange: (next: (typeof merchandisingSegments)[number]) => void;
    onVariantTypeChange: (next: ProductVariantType) => void;
    onVolumeChange: (next: (typeof launchDecantVolumesMl)[number]) => void;
    result: ReturnType<typeof validateCatalogVariantDraft>;
    segment: (typeof merchandisingSegments)[number];
    variantType: ProductVariantType;
    volumeMl: (typeof launchDecantVolumesMl)[number];
  }>) {
    const validationMessage = result.success
      ? t("catalog.validDraft")
      : (result.error.issues[0]?.message ?? t("catalog.invalidDraft"));

    return (
      <>
        <div className="workspace-heading">
          <div>
            <span className="status-pill">{t("catalog.status")}</span>
            <h2>{t("catalog.heading")}</h2>
            <p>{t("catalog.body")}</p>
          </div>
          <span className="workspace-empty-count">{t("catalog.noSavedRecords")}</span>
        </div>

        <div className="workspace-split">
          <form className="workspace-form" onSubmit={(event) => event.preventDefault()}>
            <h3>{t("catalog.draftTitle")}</h3>
            <p className="form-helper">{t("catalog.draftBody")}</p>
            <label>
              <span>{t("catalog.fragranceName")}</span>
              <input
                onChange={(event) => onFragranceNameChange(event.target.value)}
                placeholder={t("catalog.fragrancePlaceholder")}
                value={nextFragranceName}
              />
            </label>
            <label>
              <span>{t("catalog.segment")}</span>
              <select
                onChange={(event) =>
                  onSegmentChange(event.target.value as (typeof merchandisingSegments)[number])
                }
                value={nextSegment}
              >
                {merchandisingSegments.map((availableSegment) => (
                  <option key={availableSegment} value={availableSegment}>
                    {availableSegment}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>{t("catalog.variantType")}</span>
              <select
                onChange={(event) => onVariantTypeChange(event.target.value as ProductVariantType)}
                value={nextVariantType}
              >
                {productVariantTypes.map((availableVariantType) => (
                  <option key={availableVariantType} value={availableVariantType}>
                    {t(variantLabelKeys[availableVariantType])}
                  </option>
                ))}
              </select>
            </label>
            {nextVariantType === "DECANT" ? (
              <fieldset>
                <legend>{t("catalog.launchSize")}</legend>
                <div className="choice-row">
                  {launchDecantVolumesMl.map((availableVolume) => (
                    <label className="choice-button" key={availableVolume}>
                      <input
                        checked={nextVolumeMl === availableVolume}
                        name="volumeMl"
                        onChange={() => onVolumeChange(availableVolume)}
                        type="radio"
                        value={availableVolume}
                      />
                      <span>{availableVolume}ML</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            ) : null}
          </form>

          <aside className="draft-review" aria-label={t("catalog.reviewTitle")}>
            <span className={result.success ? "status-pill" : "status-pill status-pill-warning"}>
              {result.success ? t("catalog.valid") : t("catalog.needsInput")}
            </span>
            <h3>{t("catalog.reviewTitle")}</h3>
            <p>{validationMessage}</p>
            <dl>
              <div>
                <dt>{t("catalog.segment")}</dt>
                <dd>{nextSegment}</dd>
              </div>
              <div>
                <dt>{t("catalog.variantType")}</dt>
                <dd>{t(variantLabelKeys[nextVariantType])}</dd>
              </div>
              {nextVariantType === "DECANT" ? (
                <div>
                  <dt>{t("catalog.launchSize")}</dt>
                  <dd>{nextVolumeMl}ML</dd>
                </div>
              ) : null}
            </dl>
            <button disabled type="button">
              {t("catalog.saveDisabled")}
            </button>
            <p className="form-helper">{t("catalog.saveBoundary")}</p>
          </aside>
        </div>
      </>
    );
  }

  function InventoryWorkspace() {
    return (
      <>
        <div className="workspace-heading">
          <div>
            <span className="status-pill">{t("inventory.status")}</span>
            <h2>{t("inventory.heading")}</h2>
            <p>{t("inventory.body")}</p>
          </div>
        </div>
        <div className="inventory-summary-grid">
          <article>
            <span>{t("inventory.onHand")}</span>
            <strong>—</strong>
            <small>{t("inventory.notConnected")}</small>
          </article>
          <article>
            <span>{t("inventory.available")}</span>
            <strong>—</strong>
            <small>{t("inventory.notConnected")}</small>
          </article>
          <article>
            <span>{t("inventory.quarantine")}</span>
            <strong>—</strong>
            <small>{t("inventory.notConnected")}</small>
          </article>
        </div>
        <div className="empty-state">
          <h3>{t("inventory.emptyTitle")}</h3>
          <p>{t("inventory.emptyBody")}</p>
        </div>
      </>
    );
  }

  function ReceivingWorkspace({
    fxApproved: nextFxApproved,
    gate,
    onFxApprovedChange,
    onPurchaseOrderReferenceChange,
    purchaseOrderReference: nextPurchaseOrderReference,
  }: Readonly<{
    fxApproved: boolean;
    gate: ReturnType<typeof getGoodsReceiptPostingGate>;
    onFxApprovedChange: (next: boolean) => void;
    onPurchaseOrderReferenceChange: (next: string) => void;
    purchaseOrderReference: string;
  }>) {
    const gateMessage = {
      purchase_order_required: t("receiving.purchaseOrderRequired"),
      approved_fx_required: t("receiving.fxRequired"),
      runtime_not_available: t("receiving.runtimeUnavailable"),
      ready_for_server_review: t("receiving.readyForReview"),
    }[gate];

    return (
      <>
        <div className="workspace-heading">
          <div>
            <span className="status-pill">{t("receiving.status")}</span>
            <h2>{t("receiving.heading")}</h2>
            <p>{t("receiving.body")}</p>
          </div>
        </div>
        <div className="workspace-split receiving-split">
          <form className="workspace-form" onSubmit={(event) => event.preventDefault()}>
            <h3>{t("receiving.draftTitle")}</h3>
            <label>
              <span>{t("receiving.purchaseOrder")}</span>
              <input
                onChange={(event) => onPurchaseOrderReferenceChange(event.target.value)}
                placeholder={t("receiving.purchaseOrderPlaceholder")}
                value={nextPurchaseOrderReference}
              />
            </label>
            <label className="checkbox-label">
              <input
                checked={nextFxApproved}
                onChange={(event) => onFxApprovedChange(event.target.checked)}
                type="checkbox"
              />
              <span>{t("receiving.fxApproved")}</span>
            </label>
            <p className="form-helper">{t("receiving.fxHelper")}</p>
          </form>
          <aside className="receipt-gate">
            <span className="status-pill status-pill-warning">{t("receiving.gateTitle")}</span>
            <h3>{t("receiving.postingNotEnabled")}</h3>
            <p>{gateMessage}</p>
            <button disabled type="button">
              {t("receiving.postDisabled")}
            </button>
            <p className="form-helper">{t("receiving.postBoundary")}</p>
          </aside>
        </div>
      </>
    );
  }
}
