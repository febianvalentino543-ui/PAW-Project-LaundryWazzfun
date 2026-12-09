# Wazzfun Laundry: Week 8 (Integrasi Database Connection)

## 1. Pengujian CRUD dengan Postman
 
Endpoint REST API diuji menggunakan **Postman** untuk memastikan setiap operasi CRUD benar-benar memengaruhi data di database PostgreSQL. Resource yang dipakai adalah **`pesanan`** (tema laundry).
 
## 2. Daftar Endpoint

| Operasi | Method | URL | Body | Keterangan |
|---|---|---|---|---|
| Create | `POST` | `/api/pesanan` | JSON | Menambah pesanan baru |
| Read (semua) | `GET` | `/api/pesanan` | - | Mengambil seluruh pesanan |
| Read (detail) | `GET` | `/api/pesanan/:id` | - | Mengambil satu pesanan berdasarkan ID |
| Update | `PUT` | `/api/pesanan/:id/status` | JSON | Memperbarui status pesanan |
| Delete | `DELETE` | `/api/pesanan/:id` | - | Menghapus pesanan berdasarkan ID |

## 3. Hasil Pengujian

#### GET semua :
![alt text](img/week8/GetAll.png)

#### POST pesanan :
![alt text](img/week8/Post1.png)

![alt text](img/week8/Post2.png)

#### DELETE pesanan :
![alt text](img/week8/Delete1.png)

![alt text](img/week8/Delete2.png)