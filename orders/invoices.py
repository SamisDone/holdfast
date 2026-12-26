from io import BytesIO
from xml.sax.saxutils import escape

from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import Paragraph, SimpleDocTemplate, Table


def render_invoice(order):
    styles = getSampleStyleSheet()
    rows = [["SKU", "Product", "Quantity", "Unit price", "Line total"]]
    total = 0
    for item in order.items.select_related("product").order_by("id"):
        line_total = item.quantity * item.unit_price
        total += line_total
        rows.append(
            [item.product.sku, item.product.name, item.quantity, item.unit_price, line_total]
        )
    rows.append(["", "", "", "Total", total])

    buffer = BytesIO()
    SimpleDocTemplate(buffer, pagesize=A4).build(
        [
            Paragraph(f"Invoice for order {order.id}", styles["Title"]),
            Paragraph(escape(order.partner.name), styles["Normal"]),
            Table(rows, spaceBefore=20),
        ]
    )
    return buffer.getvalue()
