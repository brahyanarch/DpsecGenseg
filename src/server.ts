import type {} from './shared/types/express';
import app from './app';

const PORT = process.env.PORT || 3006;

app.listen(PORT, () => {
    console.log('Server is running on port ' + PORT);
}); 
