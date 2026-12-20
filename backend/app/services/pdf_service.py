"""ReportLab PDF aggregate welfare report generator for PersonnelCare AI."""

from __future__ import annotations

from datetime import datetime, timezone
from io import BytesIO

from reportlab.graphics.charts.barcharts import VerticalBarChart
from reportlab.graphics.charts.piecharts import Pie
from reportlab.graphics.shapes import Drawing, String
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.platypus import (
    HRFlowable,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

# PersonnelCare AI Light Palette
C_BLUE = colors.HexColor("#4A90E2")
C_BLUE_DARK = colors.HexColor("#357ABD")
C_BLUE_LIGHT = colors.HexColor("#F0F7FF")
C_GREEN = colors.HexColor("#52B788")
C_GREEN_LIGHT = colors.HexColor("#E8F5EE")
C_AMBER = colors.HexColor("#F4B942")
C_CORAL = colors.HexColor("#E57373")
C_TEXT = colors.HexColor("#243447")
C_MUTED = colors.HexColor("#64748B")
C_BORDER = colors.HexColor("#E2E8F0")


def _build_risk_pie(risk_counts: dict[str, int]) -> Drawing:
    drawing = Drawing(240, 140)
    pie = Pie()
    pie.x = 20
    pie.y = 20
    pie.width = 95
    pie.height = 95
    labels = ["Low", "Moderate", "High"]
    data = [
        risk_counts.get("Low Risk Indicator", 0),
        risk_counts.get("Moderate Risk Indicator", 0),
        risk_counts.get("High Risk Indicator", 0),
    ]
    if sum(data) == 0:
        data = [1, 0, 0]
    pie.data = data
    pie.labels = [f"{lbl} ({val})" for lbl, val in zip(labels, data)]
    pie.slices[0].fillColor = C_GREEN
    pie.slices[1].fillColor = C_AMBER
    pie.slices[2].fillColor = C_CORAL
    pie.slices.strokeColor = colors.white
    pie.slices.strokeWidth = 1.5
    pie.sideLabels = 1
    pie.simpleLabels = 0
    drawing.add(pie)
    drawing.add(
        String(120, 128, "Risk Indicator Distribution", textAnchor="middle", fontSize=9, fillColor=C_TEXT)
    )
    return drawing


def _build_dept_bar(dept_stats: list[dict]) -> Drawing:
    drawing = Drawing(270, 140)
    chart = VerticalBarChart()
    chart.x = 30
    chart.y = 32
    chart.width = 225
    chart.height = 82

    top_depts = dept_stats[:6]
    if not top_depts:
        top_depts = [{"department": "N/A", "avg_wellness": 0}]

    chart.data = [[round(float(d.get("avg_wellness", 0)), 1) for d in top_depts]]
    chart.categoryAxis.categoryNames = [d["department"][:8] for d in top_depts]
    chart.categoryAxis.labels.fontSize = 7
    chart.categoryAxis.labels.fillColor = C_MUTED
    chart.valueAxis.valueMin = 0
    chart.valueAxis.valueMax = 100
    chart.valueAxis.labels.fontSize = 7
    chart.bars[0].fillColor = C_BLUE
    chart.bars[0].strokeColor = colors.white
    drawing.add(chart)
    drawing.add(
        String(140, 128, "Avg Wellness Score by Dept", textAnchor="middle", fontSize=9, fillColor=C_TEXT)
    )
    return drawing


def generate_welfare_pdf(analytics: dict, filters: dict) -> BytesIO:
    """Build an executive, privacy-preserving aggregate PDF welfare report."""
    buf = BytesIO()
    doc = SimpleDocTemplate(
        buf,
        pagesize=A4,
        rightMargin=0.6 * inch,
        leftMargin=0.6 * inch,
        topMargin=0.55 * inch,
        bottomMargin=0.55 * inch,
        title="PersonnelCare AI — Aggregate Welfare Report",
    )

    styles = getSampleStyleSheet()
    s_title = ParagraphStyle(
        "PCTitle", parent=styles["Heading1"], fontName="Helvetica-Bold", fontSize=18, textColor=C_BLUE_DARK, spaceAfter=4
    )
    s_sub = ParagraphStyle(
        "PCSub", parent=styles["Normal"], fontName="Helvetica", fontSize=9.5, textColor=C_MUTED, spaceAfter=10
    )
    s_h2 = ParagraphStyle(
        "PCH2", parent=styles["Heading2"], fontName="Helvetica-Bold", fontSize=12, textColor=C_TEXT, spaceBefore=12, spaceAfter=6
    )
    s_body = ParagraphStyle(
        "PCBody", parent=styles["Normal"], fontName="Helvetica", fontSize=9, textColor=C_TEXT, leading=13
    )
    s_note = ParagraphStyle(
        "PCNote", parent=styles["Normal"], fontName="Helvetica-Oblique", fontSize=8, textColor=C_MUTED, leading=11
    )

    story = []
    generated_at = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    period = filters.get("period_label", "All Available Records")
    dept_filter = filters.get("department") or "All Departments"
    status_filter = filters.get("deployment_status") or "All Statuses"

    # Header banner
    header_data = [[
        Paragraph("<b>PersonnelCare AI</b><br/><font size='9' color='#64748B'>Predictive Personnel Stress &amp; Welfare Monitoring System — Aggregate Report</font>", s_title),
        Paragraph(f"<font size='8' color='#357ABD'><b>Generated:</b> {generated_at}<br/><b>Period:</b> {period}<br/><b>Department:</b> {dept_filter}</font>", s_body),
    ]]
    header_table = Table(header_data, colWidths=[4.9 * inch, 2.1 * inch])
    header_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), C_BLUE_LIGHT),
        ("BOX", (0, 0), (-1, -1), 0.75, C_BORDER),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("LEFTPADDING", (0, 0), (-1, -1), 12),
        ("RIGHTPADDING", (0, 0), (-1, -1), 12),
        ("TOPPADDING", (0, 0), (-1, -1), 10),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 10),
    ]))
    story.append(header_table)
    story.append(Spacer(1, 10))

    # Disclaimer strip
    disc = Table(
        [[Paragraph("<b>DEMO DATA NOTICE:</b> This academic report summarizes synthetic demonstration records only. Indicators are non-diagnostic decision-support signals and protect individual identity.", s_note)]],
        colWidths=[7.0 * inch],
    )
    disc.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), C_GREEN_LIGHT),
        ("BOX", (0, 0), (-1, -1), 0.5, C_GREEN),
        ("LEFTPADDING", (0, 0), (-1, -1), 10),
        ("RIGHTPADDING", (0, 0), (-1, -1), 10),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
    ]))
    story.append(disc)
    story.append(Spacer(1, 12))

    # Executive Summary KPIs
    summary = analytics.get("summary", {})
    story.append(Paragraph("1. Executive Summary Statistics", s_h2))
    kpi_data = [
        ["Total Personnel", "Active Records", "Wellness Surveys", "Avg Wellness Score", "Open Welfare Alerts", "Resolved Alerts"],
        [
            str(summary.get("total_personnel", 0)),
            str(summary.get("active_personnel", 0)),
            str(summary.get("total_surveys", 0)),
            f"{summary.get('avg_wellness_score', 0):.1f}/100",
            str(summary.get("open_alerts", 0)),
            str(summary.get("resolved_alerts", 0)),
        ],
    ]
    kpi_table = Table(kpi_data, colWidths=[1.16 * inch] * 6)
    kpi_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), C_BLUE),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, 0), 8),
        ("ALIGN", (0, 0), (-1, -1), "CENTER"),
        ("BACKGROUND", (0, 1), (-1, 1), colors.white),
        ("TEXTCOLOR", (0, 1), (-1, 1), C_TEXT),
        ("FONTNAME", (0, 1), (-1, 1), "Helvetica-Bold"),
        ("FONTSIZE", (0, 1), (-1, 1), 13),
        ("GRID", (0, 0), (-1, -1), 0.5, C_BORDER),
        ("TOPPADDING", (0, 0), (-1, -1), 8),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
    ]))
    story.append(kpi_table)
    story.append(Spacer(1, 14))

    # Charts Side-by-Side
    story.append(Paragraph("2. Visual Overview", s_h2))
    risk_counts = analytics.get("risk_distribution_map", {})
    dept_stats = analytics.get("department_stats", [])
    chart_table = Table(
        [[_build_risk_pie(risk_counts), _build_dept_bar(dept_stats)]],
        colWidths=[3.35 * inch, 3.65 * inch],
    )
    chart_table.setStyle(TableStyle([
        ("BOX", (0, 0), (0, 0), 0.5, C_BORDER),
        ("BOX", (1, 0), (1, 0), 0.5, C_BORDER),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("ALIGN", (0, 0), (-1, -1), "CENTER"),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
    ]))
    story.append(chart_table)
    story.append(Spacer(1, 12))

    # Department Aggregated Table
    story.append(Paragraph("3. Department-Wise Aggregate Indicators", s_h2))
    dept_rows = [["Department", "Personnel", "Avg Wellness", "Avg Duty Hrs", "Low Risk", "Moderate", "High Risk"]]
    for d in dept_stats:
        dept_rows.append([
            d["department"],
            str(d["count"]),
            f"{d['avg_wellness']:.1f}",
            f"{d['avg_duty_hours']:.1f}h",
            str(d.get("low_risk", 0)),
            str(d.get("moderate_risk", 0)),
            str(d.get("high_risk", 0)),
        ])
    dept_table = Table(dept_rows, colWidths=[1.8 * inch, 0.8 * inch, 0.9 * inch, 0.9 * inch, 0.85 * inch, 0.85 * inch, 0.9 * inch])
    dept_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), C_BLUE_LIGHT),
        ("TEXTCOLOR", (0, 0), (-1, 0), C_BLUE_DARK),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 8.5),
        ("ALIGN", (1, 0), (-1, -1), "CENTER"),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F8FAFC")]),
        ("GRID", (0, 0), (-1, -1), 0.5, C_BORDER),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
    ]))
    story.append(dept_table)
    story.append(Spacer(1, 12))

    # Follow-up Status & Key Findings
    story.append(Paragraph("4. Welfare Follow-Up Summary & Key Findings", s_h2))
    followup_map = analytics.get("alert_status_map", {})
    fu_rows = [[
        "New Alerts", "Under Review", "Follow-up Scheduled", "Resolved",
    ], [
        str(followup_map.get("New", 0)),
        str(followup_map.get("Under Review", 0)),
        str(followup_map.get("Follow-up Scheduled", 0)),
        str(followup_map.get("Resolved", 0)),
    ]]
    fu_table = Table(fu_rows, colWidths=[1.75 * inch] * 4)
    fu_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), C_GREEN_LIGHT),
        ("TEXTCOLOR", (0, 0), (-1, 0), C_TEXT),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, 0), 8.5),
        ("ALIGN", (0, 0), (-1, -1), "CENTER"),
        ("FONTNAME", (0, 1), (-1, 1), "Helvetica-Bold"),
        ("FONTSIZE", (0, 1), (-1, 1), 11),
        ("GRID", (0, 0), (-1, -1), 0.5, C_BORDER),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
    ]))
    story.append(fu_table)
    story.append(Spacer(1, 8))

    findings = analytics.get("key_findings", [])
    for f_text in findings:
        story.append(Paragraph(f"• {f_text}", s_body))
    story.append(Spacer(1, 10))

    # Model Evaluation Snapshot
    ml_info = analytics.get("model_performance", {})
    if ml_info:
        story.append(Paragraph("5. Active ML Model Performance (Synthetic Test Set)", s_h2))
        m_rows = [[
            "Model", "Version", "Accuracy", "Precision", "Recall", "F1-Score", "5-Fold CV",
        ], [
            ml_info.get("algorithm_name", "-"),
            ml_info.get("version_tag", "-"),
            f"{ml_info.get('accuracy', 0)*100:.1f}%",
            f"{ml_info.get('precision_weighted', 0)*100:.1f}%",
            f"{ml_info.get('recall_weighted', 0)*100:.1f}%",
            f"{ml_info.get('f1_weighted', 0)*100:.1f}%",
            f"{ml_info.get('cv_mean_accuracy', 0)*100:.1f}%",
        ]]
        m_table = Table(m_rows, colWidths=[1.45 * inch, 1.35 * inch, 0.8 * inch, 0.85 * inch, 0.75 * inch, 0.85 * inch, 0.95 * inch])
        m_table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), C_BLUE_LIGHT),
            ("TEXTCOLOR", (0, 0), (-1, 0), C_BLUE_DARK),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, -1), 8),
            ("ALIGN", (2, 0), (-1, -1), "CENTER"),
            ("GRID", (0, 0), (-1, -1), 0.5, C_BORDER),
            ("TOPPADDING", (0, 0), (-1, -1), 6),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
        ]))
        story.append(m_table)

    story.append(Spacer(1, 14))
    story.append(HRFlowable(width="100%", thickness=0.5, color=C_BORDER))
    story.append(Spacer(1, 6))
    story.append(Paragraph(
        f"Filter Summary — Status: {status_filter} | Department: {dept_filter} | Individual personal details and confidential survey comments are intentionally excluded from aggregate reports.",
        s_note,
    ))

    doc.build(story)
    buf.seek(0)
    return buf
