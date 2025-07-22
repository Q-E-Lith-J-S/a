
import { NextResponse, type NextRequest } from 'next/server';
import { collection, addDoc, serverTimestamp, getDocs, query, where, type Timestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { withApiKeyAuth } from '@/lib/api-auth';
import type { Item, ItemFormData } from '@/types';

type PostRequestBody = Omit<ItemFormData, 'imageFiles' | 'quantityInStock'> & {
    quantityInStock?: number;
};


export const POST = withApiKeyAuth(async (
    req: NextRequest, 
    context, // { params: { storeId } }
    authContext // { store } from our middleware
) => {
    try {
        const { store } = authContext;
        const body = await req.json() as PostRequestBody;

        // Basic validation
        if (!body.name || body.purchasePrice == null || body.clientSalePrice == null || body.customerSalePrice == null) {
            return NextResponse.json({ error: 'Missing required fields: name, purchasePrice, clientSalePrice, customerSalePrice.' }, { status: 400 });
        }
        
        const itemPayload: any = {
            name: body.name,
            purchasePrice: body.purchasePrice,
            clientSalePrice: body.clientSalePrice,
            customerSalePrice: body.customerSalePrice,
            quantityInStock: body.quantityInStock || 0,
            storeId: store.id,
            createdAt: serverTimestamp(),
            // Set optional fields to null if not provided, to ensure consistency
            minSalePrice: body.minSalePrice ?? null,
            maxSalePrice: body.maxSalePrice ?? null,
            measurements: body.measurements ?? null,
            notes: body.notes ?? null,
            imageUrls: [], // Images must be handled separately if needed
        };

        const docRef = await addDoc(collection(db, 'items'), itemPayload);

        return NextResponse.json({ message: 'Item created successfully', itemId: docRef.id }, { status: 201 });

    } catch (error) {
        console.error('API Error creating item:', error);
        if (error instanceof SyntaxError) {
            return NextResponse.json({ error: 'Invalid JSON in request body.' }, { status: 400 });
        }
        return NextResponse.json({ error: 'Internal Server Error.' }, { status: 500 });
    }
});


export const GET = withApiKeyAuth(async (
    req: NextRequest,
    context,
    authContext
) => {
    try {
        const { store } = authContext;
        const { searchParams } = new URL(req.url);
        const nameQuery = searchParams.get('name');

        const itemsCollectionRef = collection(db, 'items');
        let q = query(itemsCollectionRef, where('storeId', '==', store.id));

        if (nameQuery) {
            // This allows for a basic "starts-with" or "equals" search.
            // For full-text search, a more advanced solution like Algolia/Typesense is needed.
            q = query(itemsCollectionRef, 
                where('storeId', '==', store.id),
                where('name', '>=', nameQuery),
                where('name', '<=', nameQuery + '\uf8ff')
            );
        }

        const querySnapshot = await getDocs(q);
        const items = querySnapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data(),
             createdAt: (doc.data().createdAt as Timestamp)?.toDate().toISOString() || new Date().toISOString(),
        }));

        return NextResponse.json(items, { status: 200 });

    } catch (error) {
        console.error('API Error getting items:', error);
        return NextResponse.json({ error: 'Internal Server Error.' }, { status: 500 });
    }
});
