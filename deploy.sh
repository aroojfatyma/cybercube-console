#!/bin/bash

# CyberCube Console - AWS Amplify Deployment Script
# This script helps prepare your project for AWS Amplify deployment

echo "🚀 CyberCube Console - AWS Amplify Deployment Preparation"
echo "=========================================================="

# Check if git is initialized
if [ ! -d ".git" ]; then
    echo "❌ Git repository not found. Please initialize git first:"
    echo "   git init"
    echo "   git add ."
    echo "   git commit -m 'Initial commit'"
    exit 1
fi

# Check if files are committed
if [ -n "$(git status --porcelain)" ]; then
    echo "⚠️  You have uncommitted changes. Please commit them first:"
    echo "   git add ."
    echo "   git commit -m 'Prepare for Amplify deployment'"
    echo ""
    read -p "Do you want to commit now? (y/n): " -n 1 -r
    echo
    if [[ $REPLY =~ ^[Yy]$ ]]; then
        git add .
        git commit -m "Prepare for Amplify deployment"
        echo "✅ Changes committed successfully"
    else
        echo "❌ Please commit your changes before deploying"
        exit 1
    fi
fi

# Check if remote origin is set
if ! git remote get-url origin > /dev/null 2>&1; then
    echo "⚠️  No remote origin found. Please add your repository:"
    echo "   git remote add origin <your-repository-url>"
    echo "   git push -u origin main"
    exit 1
fi

# Test build locally
echo "🔨 Testing build locally..."
if npm run build; then
    echo "✅ Local build successful"
else
    echo "❌ Local build failed. Please fix the issues before deploying"
    exit 1
fi

echo ""
echo "🎉 Your project is ready for AWS Amplify deployment!"
echo ""
echo "Next steps:"
echo "1. Push your code to your Git repository:"
echo "   git push origin main"
echo ""
echo "2. Go to AWS Amplify Console:"
echo "   https://console.aws.amazon.com/amplify/"
echo ""
echo "3. Create a new app and connect your repository"
echo ""
echo "4. Configure environment variables in AWS Amplify Console"
echo ""
echo "5. Your app will be available at: https://your-app-id.amplifyapp.com"

