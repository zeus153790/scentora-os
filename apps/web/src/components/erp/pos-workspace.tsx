"use client";

import { useMemo, useState } from "react";

interface PosProduct {
  readonly id: string;
  readonly name: string;
  readonly brand: string;
  readonly sku: string;
  readonly category: string;
  readonly variant: string;
  readonly price: number;
  readonly available: number;
}

interface CartLine {
  readonly product: PosProduct;
  readonly quantity: number;
}

const products: readonly PosProduct[] = [
  {
    id: "p1",
    name: "Aventus",
    brand: "Creed",
    sku: "SKU-DCT-AVT-10",
    category: "Niche",
    variant: "10 ml decant",
    price: 145000,
    available: 24,
  },
  {
    id: "p2",
    name: "Baccarat Rouge 540",
    brand: "Maison Francis Kurkdjian",
    sku: "SKU-DCT-BR540-5",
    category: "Ultra niche",
    variant: "5 ml decant",
    price: 98000,
    available: 31,
  },
  {
    id: "p3",
    name: "Bleu de Chanel",
    brand: "Chanel",
    sku: "SKU-FB-BDC-100",
    category: "Designer",
    variant: "100 ml retail bottle",
    price: 420000,
    available: 6,
  },
  {
    id: "p4",
    name: "Oud Satin Mood",
    brand: "Maison Francis Kurkdjian",
    sku: "SKU-DCT-OSM-10",
    category: "Ultra niche",
    variant: "10 ml decant",
    price: 168000,
    available: 12,
  },
  {
    id: "p5",
    name: "Yara",
    brand: "Lattafa",
    sku: "SKU-FB-YARA-100",
    category: "UAE",
    variant: "100 ml retail bottle",
    price: 95000,
    available: 18,
  },
];

const categories = ["All", "UAE", "Designer", "Niche", "Ultra niche"] as const;

export function PosWorkspace() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<(typeof categories)[number]>("All");
  const [cart, setCart] = useState<readonly CartLine[]>([]);
  const [cashSessionOpen, setCashSessionOpen] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState("Cash");
  const [cashReceived, setCashReceived] = useState("0");

  const filteredProducts = useMemo(() => {
    const normalized = query.trim().toLowerCase();

    return products.filter((product) => {
      const categoryMatches = category === "All" || product.category === category;
      const queryMatches =
        normalized.length === 0 ||
        [product.name, product.brand, product.sku, product.variant]
          .join(" ")
          .toLowerCase()
          .includes(normalized);

      return categoryMatches && queryMatches;
    });
  }, [category, query]);

  const subtotal = cart.reduce((total, line) => total + line.product.price * line.quantity, 0);
  const discount = subtotal >= 300000 ? 10000 : 0;
  const total = subtotal - discount;
  const received = Number(cashReceived) || 0;
  const change = Math.max(0, received - total);
  const cashSaleBlocked = paymentMethod === "Cash" && !cashSessionOpen;

  function addToCart(product: PosProduct): void {
    setCart((current) => {
      const existing = current.find((line) => line.product.id === product.id);

      if (existing) {
        return current.map((line) =>
          line.product.id === product.id
            ? { ...line, quantity: Math.min(product.available, line.quantity + 1) }
            : line,
        );
      }

      return [...current, { product, quantity: 1 }];
    });
  }

  function updateQuantity(productId: string, quantity: number): void {
    setCart((current) =>
      current
        .map((line) =>
          line.product.id === productId
            ? { ...line, quantity: Math.max(1, Math.min(line.product.available, quantity)) }
            : line,
        )
        .filter((line) => line.quantity > 0),
    );
  }

  function removeLine(productId: string): void {
    setCart((current) => current.filter((line) => line.product.id !== productId));
  }

  return (
    <section className="pos-workspace">
      <header className="erp-hero">
        <div>
          <span className="status-pill status-pill-gold">High-speed checkout</span>
          <h2>Retail Point of Sale</h2>
          <p>
            Search fragrance or SKU, choose variants, build a cart, preview receipt, and protect
            cash sales behind an open cash session.
          </p>
        </div>
        <div className="erp-hero-actions">
          <button
            className={cashSessionOpen ? "button button-secondary" : "button button-primary"}
            onClick={() => setCashSessionOpen((current) => !current)}
            type="button"
          >
            {cashSessionOpen ? "Close session preview" : "Open cash session"}
          </button>
        </div>
      </header>

      <aside className={cashSessionOpen ? "erp-notice" : "erp-notice erp-notice-warning"}>
        <strong>{cashSessionOpen ? "Cash session open" : "Cash session required"}</strong>
        <p>
          Cash checkout is blocked until a cash session is open. This preview does not create a real
          sale, cash movement, receipt, or payment record.
        </p>
      </aside>

      <div className="pos-grid">
        <aside className="pos-left-panel">
          <label className="table-search">
            <span>Search products</span>
            <input
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Fragrance, brand, SKU…"
              type="search"
              value={query}
            />
          </label>

          <div className="pos-category-list">
            {categories.map((item) => (
              <button
                aria-current={category === item ? "page" : undefined}
                key={item}
                onClick={() => setCategory(item)}
                type="button"
              >
                {item}
              </button>
            ))}
          </div>
        </aside>

        <section className="pos-products" aria-label="Product grid">
          {filteredProducts.map((product) => (
            <article className="pos-product-card" key={product.id}>
              <div className="product-image-placeholder">
                <span>{product.brand.slice(0, 1)}</span>
              </div>
              <div>
                <span className="record-id">{product.sku}</span>
                <h3>{product.name}</h3>
                <p>
                  {product.brand} · {product.variant}
                </p>
                <strong>{formatMmk(product.price)}</strong>
                <small>{product.available} available</small>
              </div>
              <button onClick={() => addToCart(product)} type="button">
                Add
              </button>
            </article>
          ))}
        </section>

        <aside className="pos-cart">
          <div className="panel-header">
            <div>
              <p className="eyebrow">Checkout</p>
              <h3>Shopping cart</h3>
            </div>
            <span>{cart.length} lines</span>
          </div>

          <div className="cart-lines">
            {cart.length > 0 ? (
              cart.map((line) => (
                <article className="cart-line" key={line.product.id}>
                  <div>
                    <strong>{line.product.name}</strong>
                    <small>{line.product.variant}</small>
                    <span>{formatMmk(line.product.price)}</span>
                  </div>
                  <div className="cart-line-actions">
                    <button
                      onClick={() => updateQuantity(line.product.id, line.quantity - 1)}
                      type="button"
                    >
                      −
                    </button>
                    <span>{line.quantity}</span>
                    <button
                      onClick={() => updateQuantity(line.product.id, line.quantity + 1)}
                      type="button"
                    >
                      +
                    </button>
                    <button onClick={() => removeLine(line.product.id)} type="button">
                      Remove
                    </button>
                  </div>
                </article>
              ))
            ) : (
              <div className="empty-state">
                <h3>No items added</h3>
                <p>Search or select a category to add products.</p>
              </div>
            )}
          </div>

          <div className="checkout-form">
            <label>
              <span>Customer</span>
              <select>
                <option>Walk-in customer</option>
                <option>Ei Mon</option>
                <option>Thura</option>
                <option>Ko Min</option>
              </select>
            </label>

            <label>
              <span>Payment method</span>
              <select
                onChange={(event) => setPaymentMethod(event.target.value)}
                value={paymentMethod}
              >
                <option>Cash</option>
                <option>Bank transfer</option>
                <option>Mobile payment</option>
                <option>Other</option>
              </select>
            </label>

            {paymentMethod === "Cash" ? (
              <label>
                <span>Cash received</span>
                <input
                  inputMode="numeric"
                  onChange={(event) => setCashReceived(event.target.value)}
                  value={cashReceived}
                />
              </label>
            ) : null}

            <dl className="order-summary">
              <div>
                <dt>Subtotal</dt>
                <dd>{formatMmk(subtotal)}</dd>
              </div>
              <div>
                <dt>Discount</dt>
                <dd>{formatMmk(discount)}</dd>
              </div>
              <div>
                <dt>Total</dt>
                <dd>{formatMmk(total)}</dd>
              </div>
              {paymentMethod === "Cash" ? (
                <div>
                  <dt>Change</dt>
                  <dd>{formatMmk(change)}</dd>
                </div>
              ) : null}
            </dl>

            <button
              className="button button-primary"
              disabled={cart.length === 0 || cashSaleBlocked}
              type="button"
            >
              Confirm checkout preview
            </button>

            {cashSaleBlocked ? (
              <p className="form-helper">Open a cash session before processing cash sales.</p>
            ) : (
              <p className="form-helper">
                Preview only. This button does not create a real sale or payment.
              </p>
            )}
          </div>
        </aside>
      </div>
    </section>
  );
}

function formatMmk(value: number): string {
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 0,
    style: "currency",
    currency: "MMK",
  }).format(value);
}