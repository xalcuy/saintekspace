CREATE TABLE users(id INT AUTO_INCREMENT PRIMARY KEY,username VARCHAR(30) UNIQUE NOT NULL,password CHAR(64) NOT NULL,nama VARCHAR(100) NOT NULL,role ENUM('peminjam','admin','pimpinan') NOT NULL,prodi VARCHAR(80),no_hp VARCHAR(15));
CREATE TABLE gedung(id INT AUTO_INCREMENT PRIMARY KEY,nama VARCHAR(100) NOT NULL,lokasi VARCHAR(150));
CREATE TABLE kategori(id INT AUTO_INCREMENT PRIMARY KEY,nama VARCHAR(50) NOT NULL,jenis ENUM('ruangan','barang') NOT NULL);
CREATE TABLE aset(id INT AUTO_INCREMENT PRIMARY KEY,kode VARCHAR(20) NOT NULL,nama VARCHAR(100) NOT NULL,id_gedung INT NOT NULL,id_kategori INT NOT NULL,kapasitas INT DEFAULT 0,stok INT DEFAULT 1,kondisi VARCHAR(20) DEFAULT 'Baik',status VARCHAR(20) DEFAULT 'Tersedia',FOREIGN KEY(id_gedung) REFERENCES gedung(id),FOREIGN KEY(id_kategori) REFERENCES kategori(id));
CREATE TABLE jadwal_kuliah(id INT AUTO_INCREMENT PRIMARY KEY,id_aset INT NOT NULL,hari TINYINT NOT NULL COMMENT '1=Senin..7=Minggu',mulai TIME NOT NULL,selesai TIME NOT NULL,matkul VARCHAR(100) NOT NULL,FOREIGN KEY(id_aset) REFERENCES aset(id));
CREATE TABLE transaksi(id INT AUTO_INCREMENT PRIMARY KEY,id_user INT NOT NULL,id_aset INT NOT NULL,tgl DATE NOT NULL,tgl_kembali DATE,jam_mulai TIME NOT NULL,jam_selesai TIME,jumlah INT NOT NULL DEFAULT 1,keperluan VARCHAR(255) NOT NULL,status ENUM('Menunggu','Disetujui','Ditolak','Selesai') NOT NULL DEFAULT 'Menunggu',catatan VARCHAR(255),dibuat TIMESTAMP DEFAULT CURRENT_TIMESTAMP,FOREIGN KEY(id_user) REFERENCES users(id),FOREIGN KEY(id_aset) REFERENCES aset(id));
CREATE TABLE pengembalian(id INT AUTO_INCREMENT PRIMARY KEY,id_transaksi INT UNIQUE NOT NULL,waktu DATETIME DEFAULT CURRENT_TIMESTAMP,kondisi VARCHAR(20) NOT NULL,catatan VARCHAR(255),FOREIGN KEY(id_transaksi) REFERENCES transaksi(id));
-- Semua akun demo: password saintek123
INSERT INTO users(username,password,nama,role,prodi,no_hp) VALUES
('maha1',SHA2('saintek123',256),'Haikal Bagus Aditya','peminjam','Teknologi Informasi','081200000001'),
('mhs1',SHA2('saintek123',256),'Nabila Anggun Pratiwi','peminjam','Teknologi Informasi','081200000002'),
('petu1',SHA2('saintek123',256),'Petugas Sarana FST','admin','Sarana Prasarana','081200000003'),
('dekan1',SHA2('saintek123',256),'Wakil Dekan II','pimpinan','Pimpinan FST','081200000004');
INSERT INTO gedung(nama,lokasi) VALUES('Gedung ISDB FST','Kampus 3 UIN Walisongo'),('Integrated Laboratory Campus 3','Kampus 3 UIN Walisongo'),('Integrated Laboratory Campus 2','Kampus 2 UIN Walisongo');
INSERT INTO kategori(nama,jenis) VALUES('Ruang Kelas','ruangan'),('Ruang Teater','ruangan'),('Laboratorium','ruangan'),('Multimedia','barang'),('Audio','barang');
INSERT INTO aset(kode,nama,id_gedung,id_kategori,kapasitas,stok) VALUES
('R-2.6','Ruang Kelas 2.6',1,1,40,1),('R-3.8','Ruang Kelas 3.8',1,1,45,1),('T-01','Ruang Teater 1',1,2,150,1),('L-JK','Lab Jaringan Komputer',3,3,30,1),('L-BIO','Lab Biologi',2,3,25,1),
('FST-MM-01','Proyektor',1,4,0,5),('FST-MM-04','Kamera DSLR',1,4,0,2),('FST-AU-02','Sound System',1,5,0,4);
INSERT INTO jadwal_kuliah(id_aset,hari,mulai,selesai,matkul) VALUES
(1,1,'08:00','10:00','Sistem Informasi Manajemen'),(1,1,'13:00','15:00','Basis Data'),(1,2,'08:00','10:00','Pemrograman Web'),(1,3,'10:00','12:00','Jaringan Komputer'),(1,4,'08:00','10:00','Kalkulus'),(1,5,'13:00','15:00','Statistika'),
(2,1,'10:00','12:00','Algoritma'),(2,3,'08:00','10:00','Struktur Data'),(2,4,'13:00','15:00','Rekayasa Perangkat Lunak'),(4,2,'13:00','16:00','Praktikum Jaringan'),(4,4,'08:00','11:00','Praktikum Basis Data');
INSERT INTO transaksi(id_user,id_aset,tgl,tgl_kembali,jam_mulai,jam_selesai,jumlah,keperluan,status,catatan) VALUES
(1,3,CURDATE()+INTERVAL 3 DAY,NULL,'09:00','12:00',120,'Seminar Nasional IoT','Disetujui','Silakan gunakan sesuai jadwal'),
(2,1,CURDATE()+INTERVAL 5 DAY,NULL,'10:00','12:00',30,'Rapat HMJ','Menunggu',NULL),
(1,6,CURDATE()+INTERVAL 1 DAY,CURDATE()+INTERVAL 2 DAY,'08:00',NULL,1,'Presentasi lomba','Disetujui',NULL),
(2,7,CURDATE()+INTERVAL 4 DAY,CURDATE()+INTERVAL 5 DAY,'09:00',NULL,1,'Dokumentasi kegiatan','Menunggu',NULL);
