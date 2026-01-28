// app/apiHelpers.ts
export function handleApiError(error: any) {
    console.error('API error:', error?.response ?? error);
    if (error?.response?.data?.message) {
        return error.response.data.message;
    }
    if (error?.message) return error.message;
    return 'Unknown API error';
}