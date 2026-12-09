using System;
using System.Collections.Generic;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Security.Cryptography;
using System.Xml.Linq;
using System.Windows.Forms;

namespace Testplan {
    internal sealed class ProjectWorkbook {
        private static readonly XNamespace Sheet = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
        private static readonly XNamespace Rel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
        private static readonly string[][] Headers = {
            new[]{"产品名称"}, new[]{"产品名称","Code 名称","默认值（HEX）","Code 原文"},
            new[]{"产品名称","测试名称","引用的 Code 名称","Recipe 原文"}
        };
        private string path;
        private byte[] revision;
        private string recipePart;
        private static XDocument Read(ZipArchive zip,string name) {
            var entry=zip.GetEntry(name);
            if(entry==null||entry.Length>32*1024*1024)throw new InvalidOperationException("Excel 部件缺失或过大："+name);
            using(var input=entry.Open())return XDocument.Load(input);
        }
        private static string Text(XElement cell) {
            return string.Concat(cell.Descendants(Sheet+"t").Where(t=>!t.Ancestors(Sheet+"rPh").Any()).Select(t=>t.Value));
        }
        private static byte[] Load(string file) {
            if(new FileInfo(file).Length>16*1024*1024)throw new InvalidOperationException("Excel 文件最多 16 MB。");
            return File.ReadAllBytes(file);
        }
        private static byte[] Hash(byte[] bytes){using(var hash=SHA256.Create())return hash.ComputeHash(bytes);}
        private static string Part(ZipArchive zip,string name) {
            var tab=Read(zip,"xl/workbook.xml").Descendants(Sheet+"sheet").SingleOrDefault(x=>(string)x.Attribute("name")==name);
            if(tab==null)throw new InvalidOperationException("Excel 缺少工作表："+name);
            var id=(string)tab.Attribute(Rel+"id");
            var target=(string)Read(zip,"xl/_rels/workbook.xml.rels").Root.Elements().Single(x=>(string)x.Attribute("Id")==id).Attribute("Target");
            return new Uri(new Uri("https://workbook.invalid/xl/workbook.xml"),target).AbsolutePath.TrimStart('/');
        }
        private static List<string[]> Rows(ZipArchive zip,string part,string[] header) {
            var shared=zip.GetEntry("xl/sharedStrings.xml")==null?new string[0]:Read(zip,"xl/sharedStrings.xml").Root.Elements(Sheet+"si").Select(Text).ToArray();
            var rows=new List<string[]>();
            foreach(var row in Read(zip,part).Descendants(Sheet+"row")){
                var values=new string[header.Length];
                foreach(var cell in row.Elements(Sheet+"c")){
                    var reference=(string)cell.Attribute("r")??"";
                    if(reference.Length<2||!char.IsDigit(reference[1]))continue;
                    var column=reference[0]-'A';
                    if(column<0||column>=values.Length)continue;
                    var value=(string)cell.Element(Sheet+"v")??"";
                    var type=(string)cell.Attribute("t");
                    if(cell.Element(Sheet+"f")!=null)throw new InvalidOperationException("项目配置请使用文本单元格："+reference);
                    values[column]=type=="s"?shared[int.Parse(value)]:type=="inlineStr"?Text(cell):value;
                }
                if(values.Any(x=>!string.IsNullOrWhiteSpace(x)))rows.Add(values.Select(x=>x??"").ToArray());
            }
            if(rows.Count==0||!rows[0].SequenceEqual(header))throw new InvalidOperationException("Excel 表头应为："+string.Join("、",header));
            rows.RemoveAt(0);
            return rows;
        }
        internal string[][][] Open(IWin32Window owner,bool bundled=false) {
            var folder=AppDomain.CurrentDomain.BaseDirectory;
            var sample=Path.Combine(folder,"项目配置-21.5和17.3.xlsx");
            if(bundled){
                if(!File.Exists(sample))throw new FileNotFoundException("未找到随包 Excel："+sample);
                return LoadWorkbook(sample);
            }
            using(var dialog=new OpenFileDialog{Filter="项目配置 Excel (*.xlsx)|*.xlsx",InitialDirectory=folder,FileName=File.Exists(sample)?Path.GetFileName(sample):""}){
                if(dialog.ShowDialog(owner)!=DialogResult.OK)return null;
                return LoadWorkbook(dialog.FileName);
            }
        }
        internal string[][][] LoadWorkbook(string file) {
            var bytes=Load(file);
            using(var zip=new ZipArchive(new MemoryStream(bytes),ZipArchiveMode.Read)){
                var part=Part(zip,"Recipe");
                var tables=new[]{Rows(zip,Part(zip,"产品"),Headers[0]).ToArray(),Rows(zip,Part(zip,"Code"),Headers[1]).ToArray(),Rows(zip,part,Headers[2]).ToArray()};
                path=file;revision=Hash(bytes);recipePart=part;
                return tables;
            }
        }
        internal void Save(string[] data,bool append) {
            if(path==null||data==null||data.Length!=4||data.Any(x=>x==null||x.Length>32767))throw new InvalidOperationException("请先打开 Excel，单个单元格最多 32767 字符。");
            var bytes=Load(path);
            if(!Hash(bytes).SequenceEqual(revision))throw new InvalidOperationException("Excel 已被修改，请重新打开并核对后再保存。");
            var temporary=Path.Combine(Path.GetDirectoryName(path),Guid.NewGuid()+".tmp");
            try{
                File.WriteAllBytes(temporary,bytes);
                using(var zip=ZipFile.Open(temporary,ZipArchiveMode.Update)){
                    var xml=Read(zip,recipePart);
                    var rows=xml.Root.Element(Sheet+"sheetData");
                    var shared=zip.GetEntry("xl/sharedStrings.xml")==null?new string[0]:Read(zip,"xl/sharedStrings.xml").Root.Elements(Sheet+"si").Select(Text).ToArray();
                    Func<XElement,string,string> get=(row,col)=>{
                        var c=row.Elements(Sheet+"c").FirstOrDefault(x=>((string)x.Attribute("r")??"").StartsWith(col+(string)row.Attribute("r"),StringComparison.Ordinal));
                        if(c==null)return "";
                        var v=(string)c.Element(Sheet+"v")??"";
                        return (string)c.Attribute("t")=="s"?shared[int.Parse(v)]:(string)c.Attribute("t")=="inlineStr"?Text(c):v;
                    };
                    var rowNode=rows.Elements().Skip(1).SingleOrDefault(row=>get(row,"A").Trim()==data[0]&&get(row,"B").Trim()==data[1]);
                    if(append==(rowNode!=null))throw new InvalidOperationException(append?"测试名称已存在。":"原测试已不存在。");
                    var rowNumber=rowNode!=null?(int)rowNode.Attribute("r"):rows.Elements().Max(row=>(int)row.Attribute("r"))+1;
                    if(rowNode==null){rowNode=new XElement(Sheet+"row",new XAttribute("r",rowNumber));rows.Add(rowNode);}
                    for(int i=0;i<data.Length;i++){
                        var reference=((char)('A'+i)).ToString()+rowNumber;
                        var cell=rowNode.Elements(Sheet+"c").SingleOrDefault(c=>(string)c.Attribute("r")==reference);
                        if(cell==null){cell=new XElement(Sheet+"c",new XAttribute("r",reference));rowNode.Add(cell);}
                        cell.SetAttributeValue("t","inlineStr");
                        cell.ReplaceNodes(new XElement(Sheet+"is",new XElement(Sheet+"t",new XAttribute(XNamespace.Xml+"space","preserve"),data[i])));
                    }
                    var last=rows.Elements().Max(row=>(int)row.Attribute("r"));
                    foreach(var region in xml.Root.Elements().Where(e=>e.Name==Sheet+"dimension"||e.Name==Sheet+"autoFilter"))
                        region.SetAttributeValue("ref","A1:D"+last);
                    zip.GetEntry(recipePart).Delete();
                    using(var output=zip.CreateEntry(recipePart).Open())xml.Save(output);
                }
                if(!Hash(Load(path)).SequenceEqual(revision))throw new InvalidOperationException("Excel 已被修改，请重新打开。");
                var saved=Hash(Load(temporary));
                File.Replace(temporary,path,null);
                revision=saved;
            }finally{if(File.Exists(temporary))File.Delete(temporary);}
        }
    }
}
