# Usage: python -I t13-variants.py <metadataExample.xlsx> <outdir>  -> so7.xlsx (SO1..SO7), sum90.xlsx (assessment sums to 90)
import sys
import openpyxl

src, out = sys.argv[1], sys.argv[2]
wb = openpyxl.load_workbook(src)
ws = wb['CLO-SO']
ws['H1'], ws['I1'] = 'SO6', 'SO7'
ws['H2'], ws['I3'] = 'S', 'M'
wb.save(f'{out}/so7.xlsx')
wb = openpyxl.load_workbook(src)
wb['assessment']['B5'] = 20  # 20+20+30+20 = 90
wb.save(f'{out}/sum90.xlsx')
