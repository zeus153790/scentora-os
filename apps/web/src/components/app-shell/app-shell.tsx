/* POS layout override after base POS styles */

.pos-workspace {
  max-width: none;
}

.pos-grid {
  grid-template-columns: minmax(13rem, 15rem) minmax(28rem, 1fr) minmax(22rem, 26rem);
  gap: 1.25rem;
}

.scentora-shell-collapsed .pos-grid {
  grid-template-columns: minmax(13rem, 15rem) minmax(30rem, 1fr) minmax(22rem, 26rem);
}

.pos-products {
  grid-template-columns: repeat(auto-fit, minmax(19rem, 1fr));
}

.pos-product-card {
  min-height: 12.25rem;
}

.pos-product-card h3,
.pos-product-card .record-id,
.pos-product-card p {
  overflow-wrap: anywhere;
}

@media (max-width: 1440px) {
  .pos-grid,
  .scentora-shell-collapsed .pos-grid {
    grid-template-columns: 13rem minmax(24rem, 1fr) minmax(20rem, 23rem);
    gap: 1rem;
  }

  .pos-products {
    grid-template-columns: repeat(auto-fit, minmax(17.5rem, 1fr));
  }
}

@media (max-width: 1180px) {
  .pos-grid,
  .scentora-shell-collapsed .pos-grid {
    grid-template-columns: minmax(0, 1fr) minmax(20rem, 23rem);
  }

  .pos-left-panel {
    position: static;
    grid-column: 1 / -1;
  }
}
