// Beside the Firestore database (firebase.json). The us-central1 default made
// every Firestore read cross-region. Hosting rewrites in firebase.json name
// this region too, and must change with it.
export const FUNCTIONS_REGION = "us-east4";
