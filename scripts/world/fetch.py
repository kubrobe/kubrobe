"""Throwaway: pull Overture map features for a few small boxes, straight from S3."""
import json, os, sys
from concurrent.futures import ThreadPoolExecutor

import pyarrow as pa
import pyarrow.compute as pc
import pyarrow.fs as pafs
import pyarrow.parquet as pq

REL = "overturemaps-us-west-2/release/2026-12-16.0"
kw = dict(anonymous=True, region="us-west-2", proxy_options=os.environ["HTTPS_PROXY"],
          request_timeout=60, connect_timeout=20)
try:
    fs = pafs.S3FileSystem(tls_ca_file_path=os.environ["AWS_CA_BUNDLE"], **kw)
except TypeError:
    fs = pafs.S3FileSystem(**kw)

def fetch(theme, typ, boxes, columns, out):
    files = [f.path for f in fs.get_file_info(pafs.FileSelector(f"{REL}/theme={theme}/type={typ}/"))]
    print(theme, typ, len(files), "files", flush=True)

    def one(path):
        for attempt in range(3):
            try:
                with fs.open_input_file(path) as f:
                    pf = pq.ParquetFile(f)
                    md = pf.metadata
                    names = [md.schema.column(i).path for i in range(md.num_columns)]
                    ix = {k: names.index(f"bbox.{k}") for k in ("xmin", "xmax", "ymin", "ymax")}
                    groups = []
                    for g in range(md.num_row_groups):
                        rg = md.row_group(g)
                        s = {k: rg.column(i).statistics for k, i in ix.items()}
                        for w, s_, e, n in boxes.values():
                            if s["xmin"].min <= e and s["xmax"].max >= w and s["ymin"].min <= n and s["ymax"].max >= s_:
                                groups.append(g)
                                break
                    if not groups:
                        return None
                    return pf.read_row_groups(groups, columns=columns + ["bbox"])
            except Exception as ex:  # network hiccup: retry
                err = ex
        print("failed", path, err, flush=True)
        return None

    with ThreadPoolExecutor(24) as pool:
        tables = [t for t in pool.map(one, files) if t is not None]
    res = {k: [] for k in boxes}
    for t in tables:
        bb = t.column("bbox").combine_chunks()
        xmin, xmax = bb.field("xmin"), bb.field("xmax")
        ymin, ymax = bb.field("ymin"), bb.field("ymax")
        for name, (w, s, e, n) in boxes.items():
            mask = pc.and_(pc.and_(pc.less_equal(xmin, e), pc.greater_equal(xmax, w)),
                           pc.and_(pc.less_equal(ymin, n), pc.greater_equal(ymax, s)))
            res[name].extend(t.filter(mask).to_pylist())
    for name, rows in res.items():
        for r in rows:
            if "geometry" in r:
                r["geometry"] = r["geometry"].hex()
        json.dump(rows, open(f"{out}_{name}.json", "w"), ensure_ascii=False, default=str)
        print(name, len(rows), flush=True)

if __name__ == "__main__":
    spec = json.load(open(sys.argv[1]))
    fetch(spec["theme"], spec["type"], {k: tuple(v) for k, v in spec["boxes"].items()}, spec["columns"], spec["out"])
