from scripts.seed import seed


def test_dashboard_summary(client, make_product):
    make_product(sku="OK", initial_quantity=50, reorder_level=10, unit_price="2.00")
    make_product(sku="LOW", initial_quantity=3, reorder_level=10, unit_price="1.00")
    make_product(sku="OUT", initial_quantity=0, reorder_level=5, unit_price="1.00")
    make_product(sku="OFF", initial_quantity=0, reorder_level=5, is_active=False)

    d = client.get("/api/dashboard/summary").json()
    assert d["total_products"] == 4
    assert d["active_products"] == 3
    assert d["total_stock_units"] == 53
    assert d["total_stock_value"] == 103.0
    assert d["low_stock_count"] == 2  # inactive products are not alerted
    assert d["out_of_stock_count"] == 1
    # Biggest shortfall first.
    assert [i["sku"] for i in d["low_stock_items"]] == ["LOW", "OUT"]
    assert d["low_stock_items"][0]["shortfall"] == 7
    assert len(d["recent_transactions"]) == 2


def test_seed_data_loads(db, client):
    seed(db)
    d = client.get("/api/dashboard/summary").json()
    assert d["total_products"] == 5
    assert d["open_purchase_orders"] == 1
    assert d["low_stock_count"] > 0
    # Running seed twice is a no-op.
    seed(db)
    assert client.get("/api/dashboard/summary").json()["total_products"] == 5
