"""Builds public/samples/opay-two-accounts-2026.xlsx: an invented OPay-style statement with a wallet
and a savings sheet. No real names, amounts or references. Run: python3 scripts/make-opay-sample.py"""
import datetime as dt
from openpyxl import Workbook

start = dt.datetime(2026, 1, 1, 8, 0)
wallet, savings = [], []  # (time, description, debit, credit, reference)
ref = 0


def add(when, out_sheet, out_text, in_sheet, in_text, amount):
    global ref
    ref += 1
    code = f'SAMPLE{ref:08d}'
    if out_sheet is not None:
        out_sheet.append((when, out_text, amount, 0, code))
    if in_sheet is not None:
        in_sheet.append((when + dt.timedelta(seconds=1), in_text, 0, amount, code))


def day(n, minutes=0):
    return start + dt.timedelta(days=n, minutes=minutes)


# 317 auto-saves: money arrives, then moves to savings (amounts in kobo).
for n in range(317):
    amount = 100000 + n * 10
    add(day(n), None, '', wallet, 'Transfer from SAMPLE CLIENT | Test Bank | 000', amount)
    add(day(n, 1), wallet, 'Auto-save to OWealth Balance', savings, 'Auto-save to OWealth Balance', amount)
# 100 payments, each funded from savings first.
for n in range(100):
    amount = 250000 + n * 100
    add(day(n, 10), savings, 'Withdrawal and Payment', wallet, 'Withdrawal and Payment ', amount)
    add(day(n, 11), wallet, 'Transfer to SAMPLE TRADER | Test Bank | 000', None, '', amount)
for n in range(12):
    add(day(n * 28, 20), None, '', savings, 'OWealth Interest Earned', 1000)
# Two other savings pots that pay back into the main balance.
for i, (pot, amount) in enumerate([('Spend & Save', 50000), ('SafeBox', 4000)]):
    if pot == 'Spend & Save':
        add(day(40, 30), wallet, 'Spend & Save Deposit', None, '', amount)
        add(day(40, 29), None, '', wallet, 'Transfer from SAMPLE CLIENT | Test Bank | 000', amount)
    add(day(60 + i, 40), savings, f'{pot} Withdrawal', None, '', amount)
    add(day(60 + i, 40), None, '', savings, f'OWealth Deposit(from {pot})', amount)

book = Workbook()
book.remove(book.active)
naira = lambda k: f'₦{k / 100:,.2f}'
pots = 54000  # pot withdrawals are listed here but do not leave the main balance
for title, kind, rows, opening in [('Wallet Account Transactions', 'Wallet Account', wallet, 0),
                                   ('Savings Account Transactions', 'Savings Account', savings, 30000000)]:
    rows.sort(key=lambda r: r[0])
    debit, credit = sum(r[2] for r in rows), sum(r[3] for r in rows)
    closing = opening + credit - debit + (pots if kind == 'Savings Account' else 0)
    sheet = book.create_sheet(title)
    sheet.append([f'{kind} Statement', None, 'Date Printed', '26 Dec 2026'])
    sheet.append(['Account Name', 'SAMPLE PERSON DEMO', 'Account Number', '0000000000'])
    sheet.append(['Account Type', kind, 'Period', '01 Jan 2026-25 Dec 2026'])
    sheet.append(['Opening Balance', naira(opening), 'Total Debit', naira(debit), 'Debit Count', sum(1 for r in rows if r[2])])
    sheet.append(['Closing Balance', naira(closing), 'Total Credit', naira(credit), 'Credit Count', sum(1 for r in rows if r[3])])
    sheet.append([])
    sheet.append(['Trans. Date', 'Value Date', 'Description', 'Debit(₦)', 'Credit(₦)', 'Balance After(₦)', 'Channel', 'Transaction Reference'])
    for when, text, out, into, code in rows:
        money = lambda k: f'{k / 100:,.2f}' if k else '--'
        sheet.append([when.strftime('%d %b %Y %H:%M:%S'), when.strftime('%d %b %Y'), text, money(out), money(into), None, 'Mobile', code])
    print(title, len(rows), debit, credit, opening, closing)
book.save('public/samples/opay-two-accounts-2026.xlsx')

# A synthetic wallet with no savings account at all.
only = Workbook()
sheet = only.active
sheet.title = 'My Transactions'
sheet.append(['SYNTHETIC TEST DATA in an OPay-like layout'])
sheet.append(['Account Name', 'SAMPLE PERSON DEMO', 'Account Type', 'Wallet Account'])
sheet.append(['Opening Balance', naira(100000), 'Total Debit', naira(300000), 'Debit Count', 2])
sheet.append(['Closing Balance', naira(800000), 'Total Credit', naira(1000000), 'Credit Count', 1])
sheet.append(['Trans. Date', 'Value Date', 'Description', 'Debit(₦)', 'Credit(₦)', 'Balance After(₦)', 'Channel', 'Transaction Reference'])
sheet.append(['01 Feb 2026 09:00:00', '01 Feb 2026', 'Transfer from SAMPLE CLIENT | Test Bank | 000', '--', '10,000.00', None, 'Mobile', 'SYNTH001'])
sheet.append(['02 Feb 2026 09:00:00', '02 Feb 2026', 'Transfer to SAMPLE TRADER | Test Bank | 000', '2,000.00', '--', None, 'Mobile', 'SYNTH002'])
sheet.append(['03 Feb 2026 09:00:00', '03 Feb 2026', 'Airtime | 0000 | Test', '1,000.00', '--', None, 'Mobile', 'SYNTH003'])
only.save('public/samples/opay-wallet-only-2026.xlsx')
