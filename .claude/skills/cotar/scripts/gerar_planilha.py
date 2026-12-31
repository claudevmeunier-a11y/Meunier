"""Gera a planilha de cotação.

Uso: python gerar_planilha.py dados.json saida.xlsx

dados.json:
{"produto": "", "marca": "", "modelo": "", "quantidade": 1, "data": "DD/MM/AAAA",
 "observacoes": "",
 "ofertas": [{"loja": "", "avista": 0.0, "forma_avista": "Pix", "parcelado": 0.0,
              "parcelas": 10, "juros": "sem juros", "frete": 0.0,
              "prazo": "", "link": ""}]}

avista e parcelado = valor total dos itens (todas as unidades), sem frete.
Valor não confirmado: use null.
"""
import json
import sys

from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill

COLUNAS = ["Loja", "À vista (R$)", "Forma à vista", "Parcelado total (R$)", "Parcelas",
           "Valor da parcela (R$)", "Juros", "Desconto à vista (%)", "Frete (R$)",
           "Total à vista (R$)", "Total parcelado (R$)", "Prazo", "Link"]
LARGURAS = [24, 15, 14, 20, 10, 20, 12, 21, 12, 18, 20, 18, 60]


def gerar(dados, saida):
    wb = Workbook()
    ws = wb.active
    ws.title = "Cotação"
    ws.append(["Associação Golden Park Residence - CNPJ 10.864.303/0001-06"])
    ws.append(["Entrega: Av. M Rodovia Washington Luís, Sul, 445 - Mirassol/SP - CEP 15.135-759"])
    ws.append([f"Produto: {dados['produto']} | Marca: {dados['marca']} | Modelo: {dados['modelo']}"
               f" | Quantidade: {dados['quantidade']} | Data: {dados['data']}"])
    ws.append([])
    ws.append(COLUNAS)
    for celula in ws[5]:
        celula.font = Font(bold=True, color="FFFFFF")
        celula.fill = PatternFill("solid", fgColor="1F4E5F")
        celula.alignment = Alignment(wrap_text=True, vertical="center")

    totais = {}
    for linha, o in enumerate(dados["ofertas"], start=6):
        v = lambda chave: "a confirmar" if o.get(chave) is None else o[chave]
        # Fórmulas com IF(COUNT) para não tratar "a confirmar" como zero.
        ws.append([
            o["loja"], v("avista"), v("forma_avista"), v("parcelado"), v("parcelas"),
            f'=IF(COUNT(D{linha},E{linha})=2,D{linha}/E{linha},"a confirmar")', v("juros"),
            f'=IF(COUNT(B{linha},D{linha})=2,(D{linha}-B{linha})/D{linha},"a confirmar")', v("frete"),
            f'=IF(COUNT(B{linha},I{linha})=2,B{linha}+I{linha},"a confirmar")',
            f'=IF(COUNT(D{linha},I{linha})=2,D{linha}+I{linha},"a confirmar")',
            v("prazo"), v("link"),
        ])
        for col in "BDFIJK":
            ws[f"{col}{linha}"].number_format = "#,##0.00"
        ws[f"H{linha}"].number_format = "0.0%"
        if o.get("link"):
            ws[f"M{linha}"].hyperlink = o["link"]
            ws[f"M{linha}"].style = "Hyperlink"
        if o.get("avista") is not None and o.get("frete") is not None:
            totais[linha] = o["avista"] + o["frete"]

    if totais:
        melhor = min(totais, key=totais.get)
        for celula in ws[melhor]:
            celula.fill = PatternFill("solid", fgColor="E2F0D9")
        ws.append([])
        ws.append([f"Melhor oferta à vista com frete (entre as com frete confirmado): "
                   f"{ws[f'A{melhor}'].value}"])
        ws.cell(ws.max_row, 1).font = Font(bold=True)
    if dados.get("observacoes"):
        ws.append([f"Observações: {dados['observacoes']}"])

    for i, largura in enumerate(LARGURAS):
        ws.column_dimensions[chr(ord("A") + i)].width = largura
    ws.freeze_panes = "B6"
    ws.page_setup.orientation = "landscape"
    ws.page_setup.fitToHeight = 0
    ws.sheet_properties.pageSetUpPr.fitToPage = True
    wb.save(saida)


if __name__ == "__main__":
    with open(sys.argv[1], encoding="utf-8") as f:
        gerar(json.load(f), sys.argv[2])
