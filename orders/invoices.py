from io import BytesIO
from xml.sax.saxutils import escape

from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import Paragraph, SimpleDocTemplate, Table


# Together as wide as the text area of an A4 page.
COLUMN_WIDTHS = [85, 156, 50, 80, 80]


def items_table(order):
    normal = getSampleStyleSheet()["Normal"]
    rows = [["SKU", "Product", "Quantity", "Unit price", "Line total"]]
    total = 0
    for item in order.items.select_related("product").order_by("id"):
        line_total = item.quantity * item.unit_price
        total += line_total
        rows.append(
            [
                # Only a Paragraph wraps. Plain text would run over the next column.
                Paragraph(escape(item.product.sku), normal),
                Paragraph(escape(item.product.name), normal),
                item.quantity,
                item.unit_price,
                line_total,
            ]
        )
    rows.append(["", "", "", "Total", total])
    style = [("VALIGN", (0, 0), (-1, -1), "TOP"), ("ALIGN", (2, 0), (-1, -1), "RIGHT")]
    return Table(rows, colWidths=COLUMN_WIDTHS, style=style, spaceBefore=20)


def render_invoice(order):
    styles = getSampleStyleSheet()
    buffer = BytesIO()
    SimpleDocTemplate(buffer, pagesize=A4).build(
        [
            Paragraph(f"Invoice for order {order.id}", styles["Title"]),
            Paragraph(escape(order.partner.name), styles["Normal"]),
            items_table(order),
        ]
    )
    return buffer.getvalue()
