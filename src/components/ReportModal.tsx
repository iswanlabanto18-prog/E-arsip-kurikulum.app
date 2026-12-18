import React from 'react';
import { Teacher, Submission, ChecklistItem, AppSettings } from '../types';
import { X, Download, Printer, FileSpreadsheet } from 'lucide-react';

interface ReportModalProps {
  teachers: Teacher[];
  checklistItems: ChecklistItem[];
  submissions: Submission[];
  settings: AppSettings;
  onClose: () => void;
}

export const ReportModal: React.FC<ReportModalProps> = ({
  teachers,
  checklistItems,
  submissions,
  settings,
  onClose,
}) => {
  const { academicYear, semester, schoolName, wakasekName, wakasekNip } = settings;

  const currentSubmissions = submissions.filter(
    s => s.academicYear === academicYear && s.semester === semester
  );

  // Flatten teacher-subject pairs
  const teacherSubjects: { teacher: Teacher; subject: { id: string; name: string; classes: string[] } }[] = [];
  teachers.forEach(t => {
    t.subjects.forEach(sub => {
      teacherSubjects.push({ teacher: t, subject: sub });
    });
  });

  const handlePrint = () => {
    window.print();
  };

  const handleExportCSV = () => {
    let csvContent = "data:text/csv;charset=utf-8,";
    csvContent += `"Satuan Pendidikan","${schoolName}"\r\n`;
    csvContent += `"Tahun Ajaran / Semester","${academicYear} / ${semester}"\r\n`;
    csvContent += `"Wakasek Kurikulum","${wakasekName} (NIP: ${wakasekNip})"\r\n\r\n`;
    csvContent += "No,Nama Guru,NIP,Mata Pelajaran,Kelas,Item Selesai,Total Item,Persentase,Status Kelengkapan\r\n";

    teacherSubjects.forEach((ts, index) => {
      let approvedCount = 0;
      checklistItems.forEach(item => {
        const sub = currentSubmissions.find(
          s => s.teacherId === ts.teacher.id && s.subjectId === ts.subject.id && s.checklistItemId === item.id
        );
        if (sub && sub.status === 'Disetujui') approvedCount++;
      });
      const percent = Math.round((approvedCount / checklistItems.length) * 100);
      const statusText = percent === 100 ? 'Lengkap' : percent > 0 ? 'Sebagian' : 'Belum Lengkap';

      const row = [
        index + 1,
        `"${ts.teacher.name}"`,
        `"${ts.teacher.nip}"`,
        `"${ts.subject.name}"`,
        `"${ts.subject.classes.join(', ')}"`,
        approvedCount,
        checklistItems.length,
        `${percent}%`,
        `"${statusText}"`
      ];
      csvContent += row.join(",") + "\r\n";
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Rekap_Administrasi_Kurikulum_Semester_${semester}_${academicYear.replace('/', '-')}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4 print-modal-root">
      <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full overflow-hidden border border-slate-100 animate-in fade-in zoom-in duration-200 print-modal-card">
        
        {/* Header */}
        <div className="bg-slate-900 text-white p-6 flex items-center justify-between print-hide">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-emerald-500/20 rounded-xl flex items-center justify-center text-emerald-400 border border-emerald-500/30">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold">Laporan Rekapitulasi Kelengkapan Administrasi</h3>
              <p className="text-xs text-slate-400">Semester {semester} Tahun Ajaran {academicYear}</p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center text-slate-400 hover:text-white transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body Report Preview */}
        <div className="p-6 space-y-6 max-h-[75vh] overflow-y-auto print-modal-scroll">
          
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200">
            <div>
              <h4 className="font-bold text-slate-900">{schoolName}</h4>
              <p className="text-xs text-slate-500">Wakasek Kurikulum: {wakasekName} • NIP. {wakasekNip}</p>
            </div>
            <div className="flex items-center gap-2 print-hide">
              <button
                onClick={handlePrint}
                className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 transition shadow-sm"
              >
                <Printer className="w-4 h-4" /> Cetak / PDF
              </button>
              <button
                onClick={handleExportCSV}
                className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 transition shadow-sm"
              >
                <Download className="w-4 h-4" /> Ekspor CSV/Excel
              </button>
            </div>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 text-slate-700 font-bold uppercase tracking-wider border-b border-slate-200">
                  <th className="py-3 px-4">No</th>
                  <th className="py-3 px-4">Nama Guru & NIP</th>
                  <th className="py-3 px-4">Mata Pelajaran</th>
                  <th className="py-3 px-4">Kelas</th>
                  <th className="py-3 px-4 text-center">Disetujui</th>
                  <th className="py-3 px-4">Progres</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {teacherSubjects.map((ts, index) => {
                  let approvedCount = 0;
                  checklistItems.forEach(item => {
                    const sub = currentSubmissions.find(
                      s => s.teacherId === ts.teacher.id && s.subjectId === ts.subject.id && s.checklistItemId === item.id
                    );
                    if (sub && sub.status === 'Disetujui') approvedCount++;
                  });
                  const percent = Math.round((approvedCount / checklistItems.length) * 100);

                  return (
                    <tr key={`${ts.teacher.id}-${ts.subject.id}`} className="hover:bg-slate-50">
                      <td className="py-3 px-4 text-slate-500 font-medium">{index + 1}</td>
                      <td className="py-3 px-4">
                        <span className="font-bold text-slate-900 block">{ts.teacher.name}</span>
                        <span className="text-slate-400 text-[11px]">NIP: {ts.teacher.nip}</span>
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-800">{ts.subject.name}</td>
                      <td className="py-3 px-4">
                        {ts.subject.classes.join(', ')}
                      </td>
                      <td className="py-3 px-4 text-center font-bold text-slate-700">
                        {approvedCount} / {checklistItems.length}
                      </td>
                      <td className="py-3 px-4 w-32">
                        <div className="flex items-center space-x-2">
                          <div className="w-full bg-slate-200 rounded-full h-1.5 overflow-hidden">
                            <div 
                              className={`h-full rounded-full ${percent === 100 ? 'bg-emerald-500' : 'bg-amber-500'}`}
                              style={{ width: `${percent}%` }}
                            ></div>
                          </div>
                          <span className="font-bold text-slate-700">{percent}%</span>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                          percent === 100 
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' 
                            : 'bg-amber-50 text-amber-700 border border-amber-200'
                        }`}>
                          {percent === 100 ? 'Lengkap' : 'Belum Tuntas'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex justify-end pt-4">
            <div className="text-xs text-slate-700 min-w-[240px]">
              <p>Mengetahui,</p>
              <p className="font-semibold">Wakasek Bidang Kurikulum</p>
              <div className="h-12"></div>
              <p className="font-bold text-slate-900 underline">{wakasekName}</p>
              <p className="text-slate-500 font-mono">NIP. {wakasekNip}</p>
            </div>
          </div>

        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-100 flex justify-end print-hide">
          <button
            onClick={onClose}
            className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-sm font-semibold transition"
          >
            Tutup
          </button>
        </div>

      </div>
    </div>
  );
};
