"""
Genera database/03_complemento_victimas.sql a partir del archivo oficial del SESNSP
RNID-Víctimas_Estatal-2026-oct2026.csv (formato ancho: un mes por columna).

- Transforma a formato largo (una fila por clasificación, perfil y mes).
- Resuelve cada fila contra los catálogos existentes por nombre (no crea catálogos).
- Verifica que los registros ya cargados coincidan con el archivo oficial.
- Solo emite INSERT para las combinaciones que faltan en VICTIMAS_POR_MES.

Uso:
  python3 complementar_victimas.py <csv_oficial> <dir_exportaciones_tsv> <salida.sql>
Las exportaciones TSV (clasif.tsv, perfil.tsv, mes.tsv, vict.tsv) se obtienen con
las consultas documentadas en el README (sección "Complemento de víctimas").
"""
import csv
import sys
from pathlib import Path

MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto',
         'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']
MESES_CON_CORTE = MESES[:10]  # Corte octubre 2026: noviembre y diciembre sin registro


def leer_tsv(ruta):
    with open(ruta, encoding='utf-8', newline='') as f:
        return list(csv.DictReader(f, delimiter='\t'))


def main(csv_oficial, dir_tsv, salida):
    d = Path(dir_tsv)
    clasif = {(int(r['clave_ent']), r['tipo_delito'], r['subtipo_delito'], r['modalidad']): int(r['id_clasificacion_estatal'])
              for r in leer_tsv(d / 'clasif.tsv')}
    perfil = {(r['sexo'], r['rango_edad']): int(r['id_perfil_victima']) for r in leer_tsv(d / 'perfil.tsv')}
    mes = {r['mes']: int(r['id_mes']) for r in leer_tsv(d / 'mes.tsv')}
    existentes = {(int(r['id_clasificacion_estatal']), int(r['id_perfil_victima']), int(r['id_mes'])): int(r['victimas_mes'])
                  for r in leer_tsv(d / 'vict.tsv')}

    nuevos, coinciden, difieren, sin_catalogo = [], 0, [], []
    with open(csv_oficial, encoding='utf-8-sig', newline='') as f:
        for r in csv.DictReader(f):
            clave = (int(r['Clave_Ent']), r['Tipo de delito'], r['Subtipo de delito'], r['Modalidad'])
            idc = clasif.get(clave)
            idp = perfil.get((r['Sexo'], r['Rango de edad']))
            if idc is None or idp is None:
                sin_catalogo.append(clave)
                continue
            for m in MESES_CON_CORTE:
                k = (idc, idp, mes[m])
                v = int(r[m])
                if k in existentes:
                    if existentes[k] == v:
                        coinciden += 1
                    else:
                        difieren.append((k, existentes[k], v))
                else:
                    nuevos.append((*k, v))

    print(f'Coinciden con el archivo oficial: {coinciden:,}')
    print(f'Difieren del archivo oficial:     {len(difieren):,}')
    print(f'Sin correspondencia en catálogos: {len(sin_catalogo):,}')
    print(f'Filas nuevas a insertar:          {len(nuevos):,}  (víctimas: {sum(n[3] for n in nuevos):,})')
    if difieren or sin_catalogo:
        print('Ejemplos:', difieren[:5], sin_catalogo[:5])
        sys.exit(1)

    with open(salida, 'w', encoding='utf-8') as out:
        out.write('-- =====================================================\n')
        out.write('-- Complemento de VICTIMAS_POR_MES (solo datos, sin cambios de estructura)\n')
        out.write('-- Fuente: SESNSP, RNID-Víctimas_Estatal-2026-oct2026.csv (datos abiertos)\n')
        out.write('-- El script 01 trae víctimas solo de las entidades 1 a 16 (Michoacán incompleto).\n')
        out.write(f'-- Este script agrega las {len(nuevos):,} filas faltantes (enero a octubre 2026).\n')
        out.write('-- Generado con database/etl/complementar_victimas.py\n')
        out.write('-- =====================================================\n\n')
        out.write('USE victimas_delitos_mexico_2026;\n\nSET autocommit = 0;\nSTART TRANSACTION;\n\n')
        for i in range(0, len(nuevos), 1000):
            lote = nuevos[i:i + 1000]
            out.write('INSERT INTO VICTIMAS_POR_MES (id_clasificacion_estatal, id_perfil_victima, id_mes, victimas_mes) VALUES\n')
            out.write(',\n'.join(f'({a}, {b}, {c}, {v})' for a, b, c, v in lote))
            out.write(';\n\n')
        out.write('COMMIT;\nSET autocommit = 1;\n')


if __name__ == '__main__':
    main(*sys.argv[1:4])
