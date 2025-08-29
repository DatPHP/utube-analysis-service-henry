# YouTube Analysis Service

A Node.js service for analyzing YouTube videos with AI-powered transcription and content analysis capabilities.

## 🚀 Features

- **Video Screenshot Capture**: Uses Puppeteer to capture video thumbnails
- **Audio Extraction**: Downloads and converts YouTube audio using ytdl-core and FFmpeg
- **AI Transcription**: ElevenLabs Scribe integration for accurate speech-to-text
- **AI Detection**: GPTZero integration to analyze AI probability in content
- **Docker Support**: Containerized deployment with docker-compose
- **RESTful API**: Simple HTTP endpoints for video analysis

## ⚠️ Legal Notice

**Important**: Only analyze videos you own or have explicit permission to analyze. Ensure compliance with:
- YouTube Terms of Service
- Service provider policies (ElevenLabs, GPTZero)
- Applicable copyright and privacy laws

## 🏃‍♂️ Quick Start

### Prerequisites

- Node.js 16+ 
- FFmpeg installed and available in PATH
- Chromium browser (or use Docker)

### Local Development

1. **Clone and install dependencies**
   ```bash
   git clone <your-repo>
   cd youtube-analysis-service
   npm install
   ```

2. **Set environment variables (optional)**
   ```bash
   export ELEVENLABS_KEY=your_api_key_here
   export GPTZERO_KEY=your_api_key_here
   export CHROMIUM_PATH=/usr/bin/chromium
   ```

3. **Start the service**
   ```bash
   npm start
   ```

4. **Access the application**
   Open [http://localhost:8080](http://localhost:8080) in your browser and paste a YouTube URL

### Docker Deployment (Recommended)

```bash
docker-compose up --build -d
```

The service will be available at [http://localhost:8080](http://localhost:8080)

## 🔧 Configuration

### Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `8080` | Service port number |
| `HOST` | `0.0.0.0` | Service host address |
| `CHROMIUM_PATH` | - | Path to Chromium binary |
| `ELEVENLABS_KEY` | - | ElevenLabs API key (optional) |
| `ELEVENLABS_SCRIBE_URL` | - | Custom transcription endpoint (optional) |
| `GPTZERO_KEY` | - | GPTZero API key (optional) |
| `STORAGE_ROOT` | `./storage` | Storage directory for results |

### API Endpoints

#### POST `/analyze`
Analyze a YouTube video

**Request Body:**
```json
{
  "url": "https://www.youtube.com/watch?v=VIDEO_ID"
}
```

**Response:**
```json
{
  "id": "analysis-uuid",
  "resultUrl": "/result/analysis-uuid",
  "storage": "./storage/analysis-uuid"
}
```

#### GET `/result/:id`
Retrieve analysis results

**Response:**
```json
{
  "id": "123e4567-e89b-12d3-a456-426614174000",
  "url": "https://www.youtube.com/watch?v=EXAMPLE",
  "screenshot": "/storage/123e4567-e89b-12d3-a456-426614174000/thumbnail.png",
  "audio": "/storage/123e4567-e89b-12d3-a456-426614174000/audio.wav",
  "createdAt": "2025-08-30T08:00:00.000Z",
  "transcript": [
    {
      "text": "Hello and welcome to our channel.",
      "start": 0.0,
      "end": 2.1,
      "speaker": "Speaker 1",
      "words": [
        { "text": "Hello", "start": 0.0, "end": 0.4 },
        { "text": "and", "start": 0.4, "end": 0.6 }
      ],
      "ai_probability": 0.12
    }
  ]
}
```

### Static Assets
- Screenshots: `/storage/<id>/thumbnail.png`
- Audio files: `/storage/<id>/audio.wav`

## 🐳 Docker Deployment

### Local Docker
```bash
# Build and start
docker-compose up --build -d

# View logs
docker-compose logs -f

# Stop services
docker-compose down
```

### Google Cloud Engine Deployment

1. **Create VM instance**
   ```bash
   gcloud compute instances create youtube-analyzer \
     --zone=us-central1-a \
     --machine-type=e2-micro \
     --image-family=debian-11 \
     --image-project=debian-cloud
   ```

2. **SSH into instance and setup**
   ```bash
   gcloud compute ssh youtube-analyzer --zone=us-central1-a
   
   # Install Docker
   sudo apt-get update
   sudo apt-get install -y docker.io docker-compose
   sudo usermod -aG docker $USER
   
   # Clone and run
   git clone <your-repo>
   cd youtube-analysis-service
   docker-compose up --build -d
   ```

3. **Configure firewall**
   ```bash
   gcloud compute firewall-rules create allow-8080 \
     --allow tcp:8080 \
     --direction INGRESS \
     --priority 1000 \
     --network default \
     --source-ranges 0.0.0.0/0 \
     --description "Allow port 8080"
   ```

4. **Fallback SSH port-forward (if firewall blocked)**
   ```bash
   gcloud compute ssh youtube-analyzer --zone=us-central1-a -- -L 8080:localhost:8080
   # Then access http://localhost:8080 locally
   ```

## 🏗️ Architecture Decisions

### Design Principles
- **Puppeteer + System Chromium**: Smaller Docker images with better control
- **Pluggable Services**: Mock fallbacks for local development when API keys unavailable
- **Synchronous Processing**: Simple implementation for demo purposes
- **File-based Storage**: Simple persistence suitable for small-scale deployments

### Production Considerations
- **Job Queuing**: Implement Redis/Bull for asynchronous processing
- **Cloud Storage**: Use S3/GCS for file storage instead of local filesystem
- **Database**: Add metadata storage for analysis results
- **Load Balancing**: Multiple worker instances for high throughput

## 🧪 Testing

```bash
npm test
```

*Note: Test suite is currently a placeholder and needs implementation.*

## 📁 Project Structure

```
youtube-analysis-service/
├── index.js              # Main application entry point
├── models.js             # Data models and utilities
├── public/               # Static web interface
├── Dockerfile            # Docker container definition
├── docker-compose.yml    # Docker services configuration
├── package.json          # Node.js dependencies
└── tsconfig.json         # TypeScript configuration
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🆘 Support

For issues and questions:
- Create an issue in the repository
- Check the troubleshooting section below
- Review the API documentation

## 🔍 Troubleshooting

### Common Issues

**FFmpeg not found**
```bash
# Ubuntu/Debian
sudo apt-get install ffmpeg

# macOS
brew install ffmpeg

# Windows
# Download from https://ffmpeg.org/download.html
```

**Chromium not found**
```bash
# Ubuntu/Debian
sudo apt-get install chromium-browser

# macOS
brew install chromium

# Or set custom path in environment
export CHROMIUM_PATH=/usr/bin/chromium
```

**Permission denied errors**
```bash
# Ensure storage directory is writable
chmod 755 ./storage
```

## 📊 Performance Notes

- **Processing Time**: Depends on video length and quality
- **Storage**: ~10-50MB per video analysis
- **Memory**: ~200-500MB RAM usage during processing
- **Concurrent Requests**: Limited by system resources (implement queuing for production)

