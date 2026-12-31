# SPEC-001 Polyglot Benchmark Lab

เกณฑ์รับงานของสิ่งที่ใช้อยู่จริง เขียนย้อนหลัง 2026-12-31 จาก `PRODUCT.md` และการทดสอบที่มี ไม่ได้เพิ่มความต้องการใหม่

วัดงานเดียวกันในหลายภาษาด้วยวิธีเดียวกัน และเผยแพร่ทุกตัวเลขพร้อมบันทึกการรัน

## เกณฑ์รับงาน (acceptance criteria)

| ข้อ | ต้องเป็นจริง | พิสูจน์ด้วย |
|---|---|---|
| AC-01 | ทุกภาษาที่ลงทะเบียนให้คำตอบตรงข้อตกลงเดียวกัน | `tests/test_contract.py`: "test_registered_lanes_pass" |
| AC-02 | ภาษาที่ตอบผิดถูกจับได้ทุกงาน | `tests/test_contract.py`: "test_wrong_lane_fails_every_workload" |
| AC-03 | รุ่นย่อยทุกตัวมีรุ่นแม่ และบอกว่าต่างกันตรงไหน | `tests/test_lanes.py`: "test_every_variant_names_an_existing_parent_and_a_change" |
| AC-04 | งานตั้งเวลารันครบทุกกลุ่ม | `tests/test_lanes.py`: "test_bench_matrix_runs_every_group" |
| AC-05 | รอบทดลองแบบเร็วไม่ขึ้นหน้าเว็บ | `tests/test_build_site.py`: "test_skips_quick_runs_and_sorts_by_start_time" |
| AC-06 | สรุปผลมีค่ากลาง ต่ำสุด สูงสุด และค่าดิบทุกครั้ง | `tests/test_run_helpers.py`: "test_median_min_max_and_raw_runs" |
| AC-07 | ลำดับและผู้ชนะบนหน้าเว็บมาจากผลของรอบนั้น | `tests/test_site.py`: "test_winners_and_bar_order_come_from_the_run" |
| AC-08 | ทุกตัวเลขมีหน่วยกำกับ | `tests/test_site.py`: "test_every_value_names_its_unit" |
| AC-09 | หน้าเว็บบอกสถานะตอนโหลดและตอนโหลดไม่ได้ | `tests/test_site.py`: "test_page_has_loading_and_failure_states" |
| AC-10 | เปลี่ยนรอบเร็ว ๆ แล้วเห็นเฉพาะรอบที่เลือกล่าสุด | `tests/test_site.py`: "test_only_the_run_picked_last_reaches_the_page" |

## นอกขอบเขต

ตัวเลขเทียบกันได้เฉพาะในรอบเดียวกัน เพราะรันบนเครื่องที่ใช้ร่วมกันของ GitHub และไม่ได้บอกผลของการปรับแต่งสำหรับใช้งานจริง
