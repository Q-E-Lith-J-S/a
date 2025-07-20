
import { NextResponse } from 'next/server';

// Temporarily disabled to resolve build issues.
export async function GET() {
  return NextResponse.json({ error: 'Endpoint temporarily disabled.' }, { status: 503 });
}
export async function PUT() {
  return NextResponse.json({ error: 'Endpoint temporarily disabled.' }, { status: 503 });
}
export async function DELETE() {
  return NextResponse.json({ error: 'Endpoint temporarily disabled.' }, { status: 503 });
}
