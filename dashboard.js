<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="robots" content="noindex">
<link rel="icon" href="./logo.svg">
<title>CallMate AI Dashboard</title>
<style>
*{margin:0;padding:0;box-sizing:border-box}
body{background:#090711;color:#fff;font-family:Arial,sans-serif;padding:20px;min-height:100vh}
.wrap{max-width:900px;margin:auto}
header{display:flex;align-items:center;gap:12px;margin-bottom:24px}
header img{width:42px;height:42px;border-radius:11px}
h1{font-size:22px}.purple{color:#c39aff}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px}
.card{background:#211532;border:1px solid #49365f;border-radius:16px;padding:18px}
.card b{display:block;font-size:30px;color:#c39aff}.card span{font-size:12px;color:#a99dbb}
h2{font-size:16px;margin:26px 0 12px;color:#e8d7ff}
.bar{display:flex;align-items:center;gap:10px;margin:8px 0;font-size:13px}
.bar .n{width:130px;color:#cbbbe0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.bar .t{flex:1;background:#2b203c;border-radius:8px;height:14px;overflow:hidden}
.bar .f{height:100%;background:linear-gradient(90deg,#a66cff,#7042c5)}
.bar .v{width:30px;text-align:right;color:#a99dbb}
.cols{display:flex;align-items:flex-end;gap:6px;height:120px}
.col{flex:1;background:linear-gradient(#a66cff,#5b2fb0);border-radius:6px 6px 0 0;min-height:3px;position:relative}
.col small{position:absolute;bottom:-18px;left:50%;transform:translateX(-50%);font-size:9px;color:#8f7ca7;white-space:nowrap}
.scroll{overflow-x:auto}
table{width:100%;border-collapse:collapse;font-size:13px}
th,td{padding:10px 8px;text-align:left;border-bottom:1px solid #2b203c;white-space:nowrap}
th{color:#a99dbb;font-weight:normal}
#login{max-width:340px;margin:20vh auto;text-align:center}
input,button{width:100%;padding:14px;border-radius:12px;border:1px solid #49365f;background:#211831;color:#fff;font-size:15px;margin-top:12px}
button{background:linear-gradient(120deg,#a66cff,#7042c5);border:0;font-weight:bold;cursor:pointer}
.err{color:#ff7a8d;font-size:13px;margin-top:10px}
.hidden{display:none}
</style>
</head>
<body>