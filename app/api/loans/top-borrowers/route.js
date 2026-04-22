import { NextResponse } from 'next/server';
import { Pool } from 'pg';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

export async function GET() {
  try {
    // Query kompleks untuk menghitung total pinjaman, tanggal terakhir, dan buku favorit
    const query = `
      WITH LoanCounts AS (
          SELECT member_id, COUNT(*) as total_loans, MAX(loan_date) as last_loan_date
          FROM loans
          GROUP BY member_id
      ),
      BookCounts AS (
          SELECT member_id, book_id, COUNT(*) as times_borrowed,
                 ROW_NUMBER() OVER(PARTITION BY member_id ORDER BY COUNT(*) DESC) as rn
          FROM loans
          GROUP BY member_id, book_id
      )
      SELECT 
          m.id as member_id, m.full_name, m.email, m.member_type,
          lc.total_loans, 
          lc.last_loan_date,
          b.title as favorite_book_title, 
          bc.times_borrowed
      FROM members m
      JOIN LoanCounts lc ON m.id = lc.member_id
      JOIN BookCounts bc ON m.id = bc.member_id AND bc.rn = 1
      JOIN books b ON bc.book_id = b.id
      ORDER BY lc.total_loans DESC
      LIMIT 3;
    `;

    const { rows } = await pool.query(query);

    // Format data agar persis dengan struktur JSON di gambar
    const formattedData = rows.map(row => ({
      member_id: row.member_id,
      full_name: row.full_name,
      email: row.email,
      member_type: row.member_type,
      total_loans: parseInt(row.total_loans, 10),
      last_loan_date: row.last_loan_date,
      favorite_book: {
        title: row.favorite_book_title,
        times_borrowed: parseInt(row.times_borrowed, 10)
      }
    }));

    return NextResponse.json({
      message: "Top 3 peminjam buku berhasil diambil",
      data: formattedData
    }, { status: 200 });

  } catch (error) {
    console.error("Database error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}