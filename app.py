import os
import re
import urllib.request
import xml.etree.ElementTree as ET
from flask import Flask, jsonify, render_template

app = Flask(__name__)

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

def parse_content_html(html_content, date_str, base_link):
    """
    Parses the Atom entry content HTML which typically groups multiple updates under <h3> tags.
    Returns a list of structured update dicts.
    """
    if not html_content:
        return []

    # Split the HTML content by <h3>Tags</h3> to get individual updates
    parts = re.split(r'<h3>(.*?)</h3>', html_content)
    updates = []
    
    # If no <h3> was found, treat the whole content as one update
    if len(parts) < 3:
        clean_content = html_content.strip()
        if clean_content:
            updates.append({
                'date': date_str,
                'type': 'General',
                'content': clean_content,
                'link': base_link,
                'id': f"{date_str.replace(' ', '_').replace(',', '')}_general"
            })
        return updates

    # Iterate through split sections (alternating between category title and description body)
    for i in range(1, len(parts), 2):
        update_type = parts[i].strip()
        update_body = parts[i+1].strip() if i+1 < len(parts) else ""
        
        # Create a unique ID for front-end selection
        sanitized_type = re.sub(r'[^a-zA-Z0-9]', '', update_type).lower()
        unique_id = f"{date_str.replace(' ', '_').replace(',', '')}_{sanitized_type}_{i}"
        
        updates.append({
            'date': date_str,
            'type': update_type,
            'content': update_body,
            'link': base_link,
            'id': unique_id
        })
    return updates

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/release-notes')
def get_release_notes():
    try:
        # Fetch the XML feed
        req = urllib.request.Request(FEED_URL, headers={'User-Agent': 'Mozilla/5.0'})
        with urllib.request.urlopen(req, timeout=10) as response:
            xml_data = response.read()
            
        root = ET.fromstring(xml_data)
        ns = {'atom': 'http://www.w3.org/2005/Atom'}
        
        all_updates = []
        for entry_el in root.findall('atom:entry', ns):
            title = entry_el.find('atom:title', ns)
            date_str = title.text.strip() if title is not None else "Unknown Date"
            
            link_el = entry_el.find('atom:link[@rel="alternate"]', ns)
            link = link_el.attrib['href'] if link_el is not None else ""
            
            content_el = entry_el.find('atom:content', ns)
            content_html = content_el.text if content_el is not None else ""
            
            # Parse individual items in the content
            items = parse_content_html(content_html, date_str, link)
            all_updates.extend(items)
            
        return jsonify({
            'success': True,
            'count': len(all_updates),
            'updates': all_updates
        })
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e),
            'updates': []
        }), 500

if __name__ == '__main__':
    # Run server locally on port 5000
    app.run(host='127.0.0.1', port=5000, debug=True)
